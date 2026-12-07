import "../lib/env";
import { closeDb, getDb } from "../../src/db/client";
import { removeDemoData } from "../../src/db/seed/empty";
import { env } from "../../src/lib/env";

/**
 * `pnpm demo:remove --yes` — deletes the demo data (listings, leads, pages, people and the
 * `@demo.propel` logins) so a copy of the demo can become an agency's own install. Real
 * admins and settings stay. Refuses on the live demo (DEMO_MODE=true).
 */
if (env().DEMO_MODE) {
  console.error("[demo] DEMO_MODE is on: this is the demo itself. Turn it off first.");
  process.exit(1);
}
if (!process.argv.includes("--yes")) {
  console.error("[demo] this deletes every listing, lead and page. Re-run with --yes to confirm.");
  process.exit(1);
}

try {
  const db = await getDb();
  const { tables, logins } = await removeDemoData(db);
  console.log(`[demo] emptied ${tables} tables and removed ${logins} demo logins.`);
} catch (err) {
  console.error("[demo] failed:", err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
