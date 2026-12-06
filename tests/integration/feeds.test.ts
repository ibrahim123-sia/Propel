import { beforeEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { listingFeedRuns, listingFeeds } from "@/db/schema/feeds";
import { properties } from "@/db/schema/properties";
import { runFeedSync } from "@/features/feeds/sync";
import { adminState, testAdmin } from "../helpers/admin-context";
import { truncate } from "../helpers/db";
import { importWorld } from "../helpers/listings";

vi.mock("@/lib/auth/guards", () => import("../helpers/admin-guards-mock"));

const actor = { type: "admin" as const, id: null };

const feedXml = (items: Array<{ ref: string; price: number; title?: string }>) =>
  `<list>${items
    .map(
      (i) => `<property>
        <reference_number>${i.ref}</reference_number>
        <offering_type>RS</offering_type>
        <property_type>AP</property_type>
        <price>${i.price}</price>
        <community>Dubai Marina</community>
        <city>Dubai</city>
        <title_en>${i.title ?? `Apartment ${i.ref}`}</title_en>
        <bedroom>2</bedroom>
        <size>1200</size>
        <agent><email>sara@agency.example</email></agent>
      </property>`,
    )
    .join("")}</list>`;

describe("listing feeds", () => {
  beforeEach(async () => {
    adminState.user = testAdmin;
    await truncate(
      "listing_feed_runs",
      "listing_feeds",
      "properties",
      "property_facilities",
      "property_badges",
      "job_runs",
      "agents",
      "locations",
      "property_types",
      "facilities",
      "badges",
      "audit_log",
      "settings",
    );
  });

  it("previews, imports, updates by the feed's reference and takes missing listings off-market", async () => {
    const { db } = await importWorld();
    const [feed] = await db
      .insert(listingFeeds)
      .values({ name: "PF", adapter: "property_finder", schedule: "off" })
      .returning();
    const sync = (text: string, dryRun = false) =>
      runFeedSync(db, { feedId: feed!.id, dryRun, trigger: "upload", text, actor, userId: null });

    // Dry run: what would happen, nothing written.
    const dry = await sync(
      feedXml([
        { ref: "A1", price: 1_000_000 },
        { ref: "", price: 1 },
      ]),
      true,
    );
    expect(dry.counts).toMatchObject({ total: 2, created: 1, skipped: 1 });
    expect(dry.lines.find((l) => l.action === "skip")?.reasons).toEqual(["It has no reference."]);
    expect(await db.select().from(properties)).toHaveLength(0);
    expect(await db.select().from(listingFeedRuns)).toHaveLength(0);

    // First import: drafts linked to the feed, matched to the area and agent.
    const first = await sync(
      feedXml([
        { ref: "A1", price: 1_000_000 },
        { ref: "A2", price: 2_000_000 },
      ]),
    );
    expect(first.counts).toMatchObject({ created: 2, skipped: 0 });
    const rows = await db.select().from(properties).where(eq(properties.feedId, feed!.id));
    expect(rows.map((r) => [r.externalRef, r.status, r.source, r.price])).toEqual(
      expect.arrayContaining([
        ["A1", "draft", "feed", 100_000_000],
        ["A2", "draft", "feed", 200_000_000],
      ]),
    );

    // Same feed again: nothing changes. A new price updates instead of duplicating.
    expect(
      (
        await sync(
          feedXml([
            { ref: "A1", price: 1_000_000 },
            { ref: "A2", price: 2_000_000 },
          ]),
        )
      ).counts,
    ).toMatchObject({ created: 0, updated: 0, unchanged: 2 });
    await db.update(properties).set({ status: "available" }).where(eq(properties.feedId, feed!.id));
    const second = await sync(feedXml([{ ref: "A1", price: 950_000 }]));
    expect(second.counts).toMatchObject({ created: 0, updated: 1, offMarket: 1 });
    const [a1] = await db
      .select()
      .from(properties)
      .where(and(eq(properties.feedId, feed!.id), eq(properties.externalRef, "A1")));
    expect(a1!.price).toBe(95_000_000);
    const [a2] = await db
      .select()
      .from(properties)
      .where(and(eq(properties.feedId, feed!.id), eq(properties.externalRef, "A2")));
    expect(a2!.status).toBe("off_market");
    expect(await db.select().from(properties)).toHaveLength(2);

    // A log per real sync.
    const runs = await db
      .select()
      .from(listingFeedRuns)
      .where(eq(listingFeedRuns.feedId, feed!.id));
    expect(runs).toHaveLength(3);
    expect(runs.every((r) => r.status === "succeeded")).toBe(true);
  });
});
