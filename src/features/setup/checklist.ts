import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { agents } from "@/db/schema/people";
import { properties } from "@/db/schema/properties";
import { settings } from "@/db/schema/system";
import { loadSettings } from "@/features/settings/queries";
import { smtpFromEnv } from "@/lib/email/config";

/**
 * The first-run setup checklist (delivery kit): what an agency's owner fills in after a fresh
 * install, in order. Each step is done when the data says so, links to where it is done, and
 * can be skipped and come back to later.
 */
export type SetupStep = { key: string; title: string; detail: string; href: string; done: boolean };

const saved = async (db: DbOrTx, group: string) => {
  const [row] = await db
    .select({ id: settings.id })
    .from(settings)
    .where(and(eq(settings.agencyId, currentAgencyId()), sql`${settings.group} = ${group}`))
    .limit(1);
  return Boolean(row);
};

export async function setupSteps(
  db: DbOrTx,
  user: { twoFactorEnabled: boolean },
): Promise<SetupStep[]> {
  const [general, market, contact, ai, leads, legal, security, integrations] = [
    await loadSettings("general", db),
    await loadSettings("market", db),
    await loadSettings("contact", db),
    await loadSettings("ai", db),
    await loadSettings("leads", db),
    await loadSettings("legal", db),
    await loadSettings("security", db),
    await loadSettings("integrations", db),
  ];
  const [agentRow] = await db
    .select({ id: agents.id })
    .from(agents)
    .where(eq(agents.agencyId, currentAgencyId()))
    .limit(1);
  const [listingRow] = await db
    .select({ id: properties.id })
    .from(properties)
    .where(and(eq(properties.agencyId, currentAgencyId()), isNull(properties.deletedAt)))
    .limit(1);
  const connected = [
    Boolean(smtpFromEnv()),
    integrations.whatsapp.enabled,
    integrations.ai.enabled,
    integrations.googleMaps.enabled,
  ].filter(Boolean).length;
  return [
    {
      key: "agency",
      title: "Agency details and logos",
      detail: "Name, logo and app icon.",
      href: "/admin/settings/general",
      done: general.agencyName !== "Your Agency" && Boolean(general.logoLightId),
    },
    {
      key: "market",
      title: "Market",
      detail: "Start from a market preset: currency, units, phone format, time zone.",
      href: "/admin/settings/market",
      done: Boolean(market.countryCode),
    },
    {
      key: "languages",
      title: "Languages",
      detail: "The website is in English; the assistant answers in the visitor's language.",
      href: "/admin/settings/ai",
      done: true,
    },
    {
      key: "branding",
      title: "Branding",
      detail: "Colours and fonts of the website.",
      href: "/admin/settings/branding",
      done: await saved(db, "branding"),
    },
    {
      key: "contact",
      title: "Contact and office hours",
      detail: "Phone, email, WhatsApp, address and the hours viewings can be booked.",
      href: "/admin/settings/contact",
      done: Boolean(contact.email || contact.phone) && (await saved(db, "viewings")),
    },
    {
      key: "modules",
      title: "Modules",
      detail: "Switch off what the agency does not do.",
      href: "/admin/settings/modules",
      done: await saved(db, "modules"),
    },
    {
      key: "agents",
      title: "Agents and staff",
      detail: "Agent profiles, and invite the team.",
      href: "/admin/setup/agents",
      done: Boolean(agentRow),
    },
    {
      key: "listings",
      title: "Listings",
      detail: "Import a CSV, paste an ad, or add the first home.",
      href: "/admin/properties",
      done: Boolean(listingRow),
    },
    {
      key: "integrations",
      title: "Integrations",
      detail: `Email, WhatsApp, AI and Maps, each with "Test connection" (${connected} of 4 on).`,
      href: "/admin/settings/integrations",
      done: connected >= 2,
    },
    {
      key: "assistant",
      title: "Website assistant and follow-ups",
      detail: "Let the assistant answer visitors, and follow up quiet leads.",
      href: "/admin/settings/ai",
      done: ai.webChat.enabled && leads.followUps.enabled,
    },
    {
      key: "legal",
      title: "Legal pages",
      detail: "Choose the privacy policy and terms of use pages.",
      href: "/admin/settings/legal",
      done: Boolean(legal.privacyPageId && legal.termsPageId),
    },
    {
      key: "security",
      title: "Two-step verification",
      detail: "Required for every admin, and on for you.",
      href: "/admin/settings/security",
      done: security.require2fa && user.twoFactorEnabled,
    },
  ];
}
