import { asc, like, sql } from "drizzle-orm";
import type { Db } from "../client";
import { users } from "../schema/auth";
import { leadStages } from "../schema/master-data";
import { settings } from "../schema/system";
import { defaultLeadStages } from "@/features/lead-stages/schema";
import { resetOrder } from "./run";

/**
 * A new agency's install (16 §4, delivery kit): the data every agency needs before it adds its
 * own (the default pipeline stages); everything else starts empty and settings use their
 * market-neutral defaults. Safe to run again: it only fills what is missing.
 */
export async function setUpBaseData(db: Db): Promise<{ stages: number }> {
  const existing = await db
    .select({ id: leadStages.id })
    .from(leadStages)
    .orderBy(asc(leadStages.sortOrder));
  if (existing.length) return { stages: 0 };
  await db.insert(leadStages).values(defaultLeadStages.map((s, i) => ({ ...s, sortOrder: i })));
  return { stages: defaultLeadStages.length };
}

/**
 * Removes the demo: every listing, project, lead, conversation, page, post, place and file
 * record the demo seed made, the `@demo.propel` logins and the demo settings, then puts the
 * base data back. Real admins and the agency's settings stay. Files in storage are not
 * deleted (their records are).
 */
export async function removeDemoData(db: Db): Promise<{ tables: number; logins: number }> {
  for (const table of resetOrder) await db.execute(sql.raw(`delete from "${table}"`));
  const logins = await db
    .delete(users)
    .where(like(users.email, "%@demo.propel"))
    .returning({ id: users.id });
  await db.delete(settings).where(sql`${settings.group} = 'demo'`);
  await setUpBaseData(db);
  return { tables: resetOrder.length, logins: logins.length };
}
