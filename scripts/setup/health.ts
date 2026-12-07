import "../lib/env";
import { closeDb, getDb } from "../../src/db/client";
import { runHealthCheck } from "../../src/features/system/health";

/** `pnpm health` — the same checks as Settings -> System, for the install's own terminal. */
try {
  const lines = await runHealthCheck(await getDb());
  for (const l of lines)
    console.log(
      `${l.status === "ok" ? "OK  " : l.status === "warning" ? "WARN" : "FAIL"}  ${l.name.padEnd(16)} ${l.detail}`,
    );
  if (lines.some((l) => l.status === "failed")) process.exitCode = 1;
} catch (err) {
  console.error("[health] failed:", err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
