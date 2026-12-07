import "../lib/env";
import { parseArgs } from "node:util";
import { closeDb, getDb } from "../../src/db/client";
import { runMigrations } from "../../src/db/migrate";
import { setUpBaseData } from "../../src/db/seed/empty";
import {
  createOrPromoteAdmin,
  generatePassword,
} from "../../src/features/admin-users/create-admin";

/**
 * `pnpm setup:fresh [--admin-email owner@agency.com] [--admin-name "Owner"]` — a new agency's
 * install with no demo data: migrations, the base data (pipeline stages) and, when given, the
 * first admin (its password is printed once). Safe to run again.
 */
const { values } = parseArgs({
  options: {
    "admin-email": { type: "string" },
    "admin-name": { type: "string" },
  },
});

try {
  await runMigrations();
  console.log("[setup] migrations applied");
  const db = await getDb();
  const { stages } = await setUpBaseData(db);
  console.log(
    stages ? `[setup] ${stages} pipeline stages added` : "[setup] base data already there",
  );
  const email = values["admin-email"];
  if (email) {
    const password = generatePassword();
    const { created } = await createOrPromoteAdmin(db, {
      email,
      name: values["admin-name"] ?? email.split("@")[0]!,
      password,
    });
    console.log(`[setup] ${created ? "first admin created" : "existing user is now an admin"}`);
    console.log(`  Email:    ${email.toLowerCase()}`);
    console.log(`  Password: ${password}   (shown once, store it safely)`);
  }
  console.log("\nNext: sign in at /sign-in and follow the setup checklist on the dashboard.");
} catch (err) {
  console.error("[setup] failed:", err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
