import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { cache } from "react";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { conversations, leads, viewings } from "@/db/schema/crm";
import { properties } from "@/db/schema/properties";
import { loadSettings } from "@/features/settings/queries";
import { ActionError } from "@/lib/actions";
import { getCurrentUser } from "@/lib/auth/guards";

/**
 * Agents see their own work only (roles, 03): the leads assigned to their agent profile, and
 * the contacts, conversations and viewings that belong to those leads (unless Settings ->
 * Leads lets agents see all leads). Owners, managers, background jobs and the website see
 * everything: null.
 */
export type CrmScope = { agentId: string } | null;

/** An agent login with no agent profile linked sees nothing rather than everything. */
const NOBODY = "00000000-0000-0000-0000-000000000000";

export const crmScope = cache(async (): Promise<CrmScope> => {
  let user;
  try {
    user = await getCurrentUser();
  } catch {
    return null; // no request: a job or a script
  }
  if (!user || user.role !== "admin" || user.adminRole !== "agent") return null;
  if ((await loadSettings("leads")).agentsSeeAllLeads) return null;
  return { agentId: user.agentId ?? NOBODY };
});

const refused = () => new ActionError("This belongs to another agent's lead.", "FORBIDDEN");

/** Throws unless every lead is the agent's own (or there is no agent scope). */
export async function assertLeadsInScope(db: DbOrTx, ids: string[]): Promise<void> {
  const scope = await crmScope();
  if (!scope || ids.length === 0) return;
  const own = await db
    .select({ id: leads.id })
    .from(leads)
    .where(
      and(
        eq(leads.agencyId, currentAgencyId()),
        inArray(leads.id, ids),
        eq(leads.agentId, scope.agentId),
      ),
    );
  if (own.length !== new Set(ids).size) throw refused();
}

/** A conversation is the agent's when its lead is. */
export async function assertConversationInScope(db: DbOrTx, id: string): Promise<void> {
  const scope = await crmScope();
  if (!scope) return;
  const [row] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .innerJoin(leads, eq(leads.id, conversations.leadId))
    .where(and(eq(conversations.id, id), eq(leads.agentId, scope.agentId)))
    .limit(1);
  if (!row) throw refused();
}

/** A viewing is the agent's when it is theirs to show. */
export async function assertViewingInScope(db: DbOrTx, id: string): Promise<void> {
  const scope = await crmScope();
  if (!scope) return;
  const [row] = await db
    .select({ id: viewings.id })
    .from(viewings)
    .where(and(eq(viewings.id, id), eq(viewings.agentId, scope.agentId)))
    .limit(1);
  if (!row) throw refused();
}

/** SQL: the contact has a lead of the agent's. */
export const contactInScope = (scope: CrmScope, contactIdColumn: unknown) =>
  scope
    ? sql`exists (select 1 from leads sl where sl.contact_id = ${contactIdColumn} and sl.agent_id = ${scope.agentId} and sl.merged_into_id is null)`
    : undefined;

/** SQL: the conversation's lead is the agent's. */
export const conversationInScope = (scope: CrmScope) =>
  scope
    ? sql`exists (select 1 from leads sl where sl.id = ${conversations.leadId} and sl.agent_id = ${scope.agentId})`
    : undefined;

/**
 * Listings an agent may change: their own (the listing's agent), and only while Settings ->
 * Leads lets agents edit listings. Everyone else may change any listing.
 */
export async function assertListingsEditable(db: DbOrTx, ids: string[]): Promise<void> {
  let user;
  try {
    user = await getCurrentUser();
  } catch {
    return;
  }
  if (!user || user.adminRole !== "agent") return;
  if (!(await loadSettings("leads")).agentsEditListings)
    throw new ActionError("Agents cannot change listings in this agency.", "FORBIDDEN");
  if (ids.length === 0) return;
  const own = await db
    .select({ id: properties.id })
    .from(properties)
    .where(
      and(
        eq(properties.agencyId, currentAgencyId()),
        inArray(properties.id, ids),
        eq(properties.agentId, user.agentId ?? NOBODY),
      ),
    );
  if (own.length !== new Set(ids).size)
    throw new ActionError("You can only change your own listings.", "FORBIDDEN");
}
