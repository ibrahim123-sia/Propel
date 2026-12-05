import "server-only";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { jobRuns } from "@/db/schema/system";
import { runCheck, type TestableIntegration } from "@/features/integrations/checks";
import { loadSettings } from "@/features/settings/queries";
import { env } from "@/lib/env";
import { getStorage } from "@/lib/storage";

/**
 * The install's health in one list (Settings -> System, `pnpm health`): environment, database,
 * file storage, the scheduler, every integration that is turned on, the AI provider and email.
 * Each line says what is wrong in plain words; nothing is changed except a small test file in
 * storage, written and deleted again.
 */
export type HealthLine = { name: string; status: "ok" | "warning" | "failed"; detail: string };

const REQUIRED_ENV = [
  "DATABASE_URL",
  "APP_URL",
  "BETTER_AUTH_SECRET",
  "SECRETS_ENCRYPTION_KEY",
  "INTERNAL_JOB_SECRET",
] as const;

/** The scheduler runs at least once a day on every host (every minute where it can). */
const SCHEDULER_LATE_HOURS = 26;

async function timed<T>(run: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = Date.now();
  const value = await run();
  return { value, ms: Date.now() - started };
}

export async function runHealthCheck(db?: DbOrTx, now = new Date()): Promise<HealthLine[]> {
  const conn = db ?? (await getDb());
  const lines: HealthLine[] = [];
  const e = env();

  const missing = REQUIRED_ENV.filter((name) => !process.env[name]?.trim());
  lines.push(
    missing.length
      ? { name: "Environment", status: "failed", detail: `Missing: ${missing.join(", ")}` }
      : e.PROPEL_ENV === "production" && !e.APP_URL?.startsWith("https://")
        ? { name: "Environment", status: "warning", detail: "APP_URL should start with https://" }
        : { name: "Environment", status: "ok", detail: "Required settings are present" },
  );

  try {
    const { ms } = await timed(() => conn.execute(sql`select 1`));
    lines.push({ name: "Database", status: "ok", detail: `Answered in ${ms} ms` });
  } catch (err) {
    lines.push({
      name: "Database",
      status: "failed",
      detail: (err as Error).message.slice(0, 200),
    });
  }

  try {
    const storage = await getStorage();
    const key = `health/check-${now.getTime()}.txt`;
    await storage.put(key, new TextEncoder().encode("ok"), "text/plain");
    await storage.delete([key]);
    lines.push({ name: "File storage", status: "ok", detail: `Writable (${storage.name})` });
  } catch (err) {
    lines.push({
      name: "File storage",
      status: "failed",
      detail: `Cannot write: ${(err as Error).message.slice(0, 200)}`,
    });
  }

  const [lastCron] = await conn
    .select({ at: jobRuns.createdAt })
    .from(jobRuns)
    .where(and(eq(jobRuns.agencyId, currentAgencyId()), like(jobRuns.name, "cron:%")))
    .orderBy(desc(jobRuns.createdAt))
    .limit(1);
  const hoursAgo = lastCron ? (now.getTime() - lastCron.at.getTime()) / 3_600_000 : null;
  lines.push(
    hoursAgo === null
      ? {
          name: "Scheduler",
          status: "warning",
          detail: "No scheduled run logged yet: check the cron trigger calls /api/internal/cron",
        }
      : hoursAgo > SCHEDULER_LATE_HOURS
        ? {
            name: "Scheduler",
            status: "failed",
            detail: `Last run ${Math.round(hoursAgo)} hours ago: the cron trigger is not running`,
          }
        : {
            name: "Scheduler",
            status: "ok",
            detail: `Last run ${hoursAgo < 1 ? "within the hour" : `${Math.round(hoursAgo)} h ago`}`,
          },
  );

  const integrations = await loadSettings("integrations", conn);
  const checks: Array<[string, TestableIntegration, boolean]> = [
    ["Google Maps", "googleMaps", integrations.googleMaps.enabled],
    ["Google Calendar", "googleCalendar", integrations.googleCalendar.enabled],
    ["WhatsApp", "whatsapp", integrations.whatsapp.enabled],
    ["AI provider", "ai", integrations.ai.enabled],
  ];
  for (const [name, key, enabled] of checks) {
    if (!enabled) {
      lines.push({ name, status: "ok", detail: "Turned off" });
      continue;
    }
    const result = await runCheck(key, conn).catch((err: Error) => ({
      ok: false,
      message: err.message,
    }));
    lines.push({ name, status: result.ok ? "ok" : "failed", detail: result.message });
  }

  if (e.EMAIL_DELIVERY === "off")
    lines.push({
      name: "Email",
      status: "warning",
      detail: "Paused (EMAIL_DELIVERY=off): emails stay in the email log",
    });
  else {
    const result = await runCheck("email", conn);
    lines.push({
      name: "Email",
      status: result.ok ? "ok" : "failed",
      detail: result.message,
    });
  }
  return lines;
}
