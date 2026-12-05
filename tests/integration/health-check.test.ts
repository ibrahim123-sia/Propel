import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { jobRuns } from "@/db/schema/system";
import { runHealthCheck } from "@/features/system/health";
import { truncate } from "../helpers/db";

describe("health check (delivery kit)", () => {
  beforeEach(() => truncate("job_runs", "settings"));

  it("names every part and what is wrong", async () => {
    const db = await getDb();
    const now = new Date("2026-12-05T12:00:00Z");
    const first = await runHealthCheck(db, now);
    expect(first.map((l) => l.name)).toEqual([
      "Environment",
      "Database",
      "File storage",
      "Scheduler",
      "Google Maps",
      "Google Calendar",
      "WhatsApp",
      "AI provider",
      "Email",
    ]);
    const by = (name: string) => first.find((l) => l.name === name)!;
    expect(by("Database").status).toBe("ok");
    expect(by("File storage").status).toBe("ok");
    expect(by("Scheduler").status).toBe("warning");
    expect(by("WhatsApp")).toMatchObject({ status: "ok", detail: "Turned off" });

    // A scheduled run a day and a half ago means the trigger stopped; an hour ago is fine.
    await db.insert(jobRuns).values({
      name: "cron:alerts.daily-digest",
      status: "succeeded",
      attempts: 1,
      createdAt: new Date("2026-12-04T00:00:00Z"),
    });
    expect((await runHealthCheck(db, now)).find((l) => l.name === "Scheduler")!.status).toBe(
      "failed",
    );
    await db.insert(jobRuns).values({
      name: "cron:jobs.retention",
      status: "succeeded",
      attempts: 1,
      createdAt: new Date("2026-12-05T11:00:00Z"),
    });
    expect((await runHealthCheck(db, now)).find((l) => l.name === "Scheduler")!.status).toBe("ok");
  });
});
