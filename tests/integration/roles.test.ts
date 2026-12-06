import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { contacts, conversations, leads, viewings } from "@/db/schema/crm";
import { agents } from "@/db/schema/people";
import { listContacts, loadContactPage } from "@/features/contacts/queries";
import { updateConversation } from "@/features/inbox/actions";
import { listConversations, loadConversation } from "@/features/inbox/queries";
import { bulkUpdateLeads, changeLeadStage } from "@/features/leads/actions";
import { leadSortable } from "@/features/leads/filters";
import { addLeadNote } from "@/features/leads/lead-actions";
import { leadIdsFor } from "@/features/leads/list";
import { loadLeadPage } from "@/features/leads/page-data";
import { saveSettingsGroup } from "@/features/settings/actions";
import { patchSettings } from "@/features/settings/mutations";
import { defaultsFor } from "@/features/settings/schema";
import { setViewingStatusAction } from "@/features/viewings/admin-actions";
import { listCalendarViewings } from "@/features/viewings/admin";
import { newId } from "@/lib/ids";
import { parseTableParams } from "@/lib/table-params";
import { adminState, testAdmin } from "../helpers/admin-context";
import { truncate } from "../helpers/db";

vi.mock("@/lib/auth/guards", () => import("../helpers/admin-guards-mock"));
vi.mock("next/cache", async (orig) => ({
  ...((await orig()) as object),
  updateTag: () => undefined,
  revalidateTag: () => undefined,
  refresh: () => undefined,
}));

const system = { type: "system" as const, id: null };
const table = () =>
  parseTableParams({}, { sortable: leadSortable, defaultSort: { id: "created", desc: true } });

async function world() {
  const db = await getDb();
  const [mine, theirs] = [newId(), newId()];
  await db.insert(agents).values([
    { id: mine, name: "Sara Khan", slug: "sara" },
    { id: theirs, name: "Ben Ali", slug: "ben" },
  ]);
  const lead = async (agentId: string, name: string) => {
    const contactId = newId();
    const id = newId();
    await db.insert(contacts).values({ id: contactId, name });
    await db.insert(leads).values({ id, contactId, agentId, source: "form" });
    const [conv] = await db
      .insert(conversations)
      .values({ channel: "web_chat", contactId, leadId: id, status: "human" })
      .returning({ id: conversations.id });
    const [v] = await db
      .insert(viewings)
      .values({
        leadId: id,
        contactId,
        agentId,
        type: "in_person",
        startsAt: new Date("2026-12-10T08:00:00Z"),
        endsAt: new Date("2026-12-10T08:30:00Z"),
        status: "confirmed",
        source: "admin",
      })
      .returning({ id: viewings.id });
    return { id, contactId, conversationId: conv!.id, viewingId: v!.id };
  };
  return {
    db,
    mine,
    theirs,
    a: await lead(mine, "Mina Park"),
    b: await lead(theirs, "Omar Haddad"),
  };
}

const asAgent = (agentId: string) =>
  (adminState.user = { ...testAdmin, adminRole: "agent", agentId });

describe("roles: an agent works their own leads only", () => {
  beforeEach(async () => {
    await truncate(
      "viewings",
      "messages",
      "conversations",
      "lead_events",
      "leads",
      "contacts",
      "agents",
      "settings",
      "audit_log",
    );
    adminState.user = testAdmin;
  });

  it("cannot read another agent's lead, contact, conversation or viewing", async () => {
    const { db, mine, a, b } = await world();
    asAgent(mine);
    expect(await leadIdsFor(table(), db)).toEqual([a.id]);
    expect(await loadLeadPage(db, b.id)).toBeNull();
    expect(await loadLeadPage(db, a.id)).not.toBeNull();
    const convs = await listConversations(db, {
      status: "all",
      channel: "all",
      q: "",
      unread: false,
    });
    expect(convs.map((c) => c.id)).toEqual([a.conversationId]);
    expect(await loadConversation(db, b.conversationId)).toBeNull();
    const cal = await listCalendarViewings(db, {
      from: new Date("2026-12-01T00:00:00Z"),
      to: new Date("2026-12-31T00:00:00Z"),
    });
    expect(cal.map((v) => v.id)).toEqual([a.viewingId]);
    const people = await listContacts(
      parseTableParams(
        {},
        {
          sortable: ["name", "created", "activity"] as const,
          defaultSort: { id: "created", desc: true },
        },
      ) as never,
      db,
    );
    expect(people.rows.map((r) => r.id)).toEqual([a.contactId]);
    expect(await loadContactPage(db, b.contactId)).toBeNull();
  });

  it("cannot change another agent's lead, conversation or viewing", async () => {
    const { mine, b, a } = await world();
    asAgent(mine);
    const refused = { ok: false, code: "FORBIDDEN" };
    expect(await addLeadNote({ id: b.id, body: "hello" })).toMatchObject(refused);
    expect(await addLeadNote({ id: a.id, body: "hello" })).toMatchObject({ ok: true });
    expect(
      await bulkUpdateLeads({ ids: [a.id, b.id], action: { type: "tag", tag: "vip" } }),
    ).toMatchObject(refused);
    expect(await updateConversation({ id: b.conversationId, action: "close" })).toMatchObject(
      refused,
    );
    expect(await setViewingStatusAction({ id: b.viewingId, status: "cancelled" })).toMatchObject(
      refused,
    );
    // Settings are not an agent's.
    expect(
      await saveSettingsGroup({ group: "general", value: defaultsFor("general") }),
    ).toMatchObject(refused);
    void changeLeadStage;
  });

  it("sees every lead when the agency allows it; a manager always does; marketing never", async () => {
    const { db, mine, a, b } = await world();
    await patchSettings(db, "leads", { agentsSeeAllLeads: true }, system);
    asAgent(mine);
    expect(new Set(await leadIdsFor(table(), db))).toEqual(new Set([a.id, b.id]));
    await patchSettings(db, "leads", { agentsSeeAllLeads: false }, system);
    adminState.user = { ...testAdmin, adminRole: "manager" };
    expect(new Set(await leadIdsFor(table(), db))).toEqual(new Set([a.id, b.id]));
    adminState.user = { ...testAdmin, adminRole: "marketing" };
    expect(await addLeadNote({ id: a.id, body: "hi" })).toMatchObject({
      ok: false,
      code: "FORBIDDEN",
    });
  });
});
