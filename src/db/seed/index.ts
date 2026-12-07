import "../../../scripts/lib/env";
import { parseArgs } from "node:util";
import { and, like, ne } from "drizzle-orm";
import { users } from "@/db/schema/auth";
import { backfillEmbeddings } from "@/features/ai/embeddings";
import { closeDb, getDb } from "../client";
import { demoPresets } from "./presets";
import { withExtraListings } from "./extra-listings";
import { seedPreset } from "./run";
import type { SeedPreset } from "./types";

/**
 * `pnpm db:seed [--preset=haven-dune|us-demo] [--reset]` (16 §1, §2). Prints the demo logins
 * once. Switching market is a reseed with the other preset: only settings and data change.
 * --reset replaces the demo data (listings, projects, master data, files) in this database.
 */
const presets: Record<string, SeedPreset> = demoPresets;

const { values } = parseArgs({
  options: {
    preset: { type: "string", default: "haven-dune" },
    reset: { type: "boolean", default: false },
    /** Total listings: the preset's own, then more made in their image (extra-listings.ts). */
    listings: { type: "string" },
    /** One login only: the owner admin; no staff, demo viewer or demo customers. */
    "one-user": { type: "boolean", default: false },
  },
});

const chosen = presets[values.preset!];
if (!chosen) {
  console.error(`Unknown preset "${values.preset}". Presets: ${Object.keys(presets).join(", ")}`);
  process.exit(1);
}
const total = values.listings ? Number(values.listings) : 0;
if (values.listings && !(Number.isInteger(total) && total > 0 && total <= 1000)) {
  console.error("--listings takes a whole number from 1 to 1000.");
  process.exit(1);
}
const sized = total ? withExtraListings(chosen, total) : chosen;
const preset = values["one-user"]
  ? { ...sized, admins: sized.admins.slice(0, 1), customers: [] }
  : sized;

try {
  const db = await getDb();
  const started = Date.now();
  const { admins, customers, counts } = await seedPreset(db, preset, {
    reset: values.reset,
    onProgress: (step) => console.log(`  ${step}…`),
  });
  if (values["one-user"]) {
    // Demo logins left by an earlier seed (staff, viewer, customers) go; real users stay.
    const owner = preset.admins[0]!.email;
    const removed = await db
      .delete(users)
      .where(and(like(users.email, "%@demo.propel"), ne(users.email, owner)))
      .returning({ email: users.email });
    if (removed.length) console.log(`  removed ${removed.length} other demo logins`);
  }
  // The assistants' search index (10 §1); test embeddings unless running on Cloudflare.
  const indexed = await backfillEmbeddings(db);
  console.log(`  search index: ${indexed.indexed} indexed, ${indexed.unchanged} unchanged`);
  console.log(`Seeded "${preset.key}" in ${Math.round((Date.now() - started) / 1000)} s:`);
  for (const [table, n] of Object.entries(counts)) console.log(`  ${table.padEnd(16)} ${n}`);
  console.log("\nStart (or restart) the app after seeding so it reads the new data.");
  console.log("\nDemo logins (shown once; two-step verification is off for the demo):");
  for (const a of admins)
    console.log(
      `  ${a.email.padEnd(22)} ${a.password}${a.readOnly ? "   (read-only viewer)" : ""}`,
    );
  console.log("\nDemo customers (the site's /account area):");
  for (const c of customers) console.log(`  ${c.email.padEnd(26)} ${c.password}`);
} catch (err) {
  console.error("Seeding failed:", err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
