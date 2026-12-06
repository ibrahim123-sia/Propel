import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { listingFeeds } from "@/db/schema/feeds";
import { log } from "@/lib/log";
import { runFeedSync } from "./sync";

const system = { type: "system", id: null } as const;

/** The daily sync of every active feed that has an address (one failing feed never stops the rest). */
export async function runScheduledFeeds(db: Db) {
  const feeds = await db
    .select({ id: listingFeeds.id, name: listingFeeds.name })
    .from(listingFeeds)
    .where(
      and(
        eq(listingFeeds.agencyId, currentAgencyId()),
        eq(listingFeeds.isActive, true),
        eq(listingFeeds.schedule, "daily"),
        isNotNull(listingFeeds.sourceUrl),
      ),
    );
  const results: Array<{ feed: string; ok: boolean; error?: string }> = [];
  for (const f of feeds) {
    try {
      await runFeedSync(db, {
        feedId: f.id,
        dryRun: false,
        trigger: "schedule",
        actor: system,
        userId: null,
      });
      results.push({ feed: f.name, ok: true });
    } catch (err) {
      log("warn", "feeds.sync_failed", { feed: f.name, error: (err as Error).message });
      results.push({ feed: f.name, ok: false, error: (err as Error).message });
    }
  }
  return { feeds: results.length, results };
}
