/** Server code (used by the auth config, which the create-admin script also loads). */
import { and, eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { users } from "@/db/schema/auth";
import { contacts } from "@/db/schema/crm";
import { LOCALE_COOKIE, type SiteLocale } from "@/lib/i18n/locales";
import { emailLocales } from "./email-i18n";

/** A language customer emails are written in, else null. */
function emailLocale(value: string | null | undefined): SiteLocale | null {
  const code = value?.trim().toLowerCase().split(/[-_]/)[0];
  return code && (emailLocales as string[]).includes(code) ? (code as SiteLocale) : null;
}

/**
 * The language of the site page the visitor is on (the middleware's cookie), inside a
 * request; null in jobs and scripts.
 */
export async function requestLocale(): Promise<SiteLocale | null> {
  try {
    const { cookies } = await import("next/headers");
    return emailLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  } catch {
    return null;
  }
}

/**
 * Which language to write to this customer in: their contact's language (chat or the form
 * they sent), else their account's, else the page they are on, else English.
 */
export async function recipientLocale(db: DbOrTx, email: string | null | undefined) {
  const address = email?.trim().toLowerCase();
  if (address) {
    const [contact] = await db
      .select({ language: contacts.preferredLanguage })
      .from(contacts)
      .where(
        and(eq(contacts.agencyId, currentAgencyId()), sql`lower(${contacts.email}) = ${address}`),
      )
      .limit(1);
    const fromContact = emailLocale(contact?.language);
    if (fromContact) return fromContact;
    const [user] = await db
      .select({ language: users.language })
      .from(users)
      .where(sql`lower(${users.email}) = ${address}`)
      .limit(1);
    const fromUser = emailLocale(user?.language);
    if (fromUser) return fromUser;
  }
  return (await requestLocale()) ?? "en";
}
