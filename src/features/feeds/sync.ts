import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import {
  listingFeedRuns,
  listingFeeds,
  type FeedRunCounts,
  type FeedRunLine,
} from "@/db/schema/feeds";
import { properties, propertyFacilities } from "@/db/schema/properties";
import { checkRow, matchByName, type FieldKey, type ImportDraft } from "@/features/properties/csv";
import { createImportedDraft, loadImportContext } from "@/features/properties/import";
import { searchTextFor } from "@/features/properties/save";
import { changeStatus } from "@/features/properties/status-change";
import type { AuditActor } from "@/lib/audit";
import { renderRichText } from "@/lib/rich-text";
import { parseFeed, type FeedItem } from "./adapters";

/**
 * One sync of a listing feed (Phase 6). Each listing is matched by the feed's own reference:
 * new ones are created as drafts (photos are fetched in the background), changed ones are
 * updated, and listings the feed no longer has go off-market (never deleted). A dry run
 * works out the same lines without writing anything.
 */

export const MAX_FEED_BYTES = 25 * 1024 * 1024;
const MAX_LINES = 2000;

/** The feed file from its address (size and time limited). */
export async function fetchFeed(url: string, fetcher: typeof fetch = fetch): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The feed address is not a valid URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:")
    throw new Error("The feed address must start with https://.");
  const res = await fetcher(parsed, {
    signal: AbortSignal.timeout(60_000),
    headers: { accept: "application/xml, text/xml, application/json, text/csv, */*" },
  });
  if (!res.ok) throw new Error(`The feed address answered ${res.status}.`);
  const length = Number(res.headers.get("content-length") ?? 0);
  if (length > MAX_FEED_BYTES) throw new Error("The feed is larger than 25 MB.");
  const text = await res.text();
  if (text.length > MAX_FEED_BYTES) throw new Error("The feed is larger than 25 MB.");
  return text;
}

type Existing = {
  id: string;
  externalRef: string | null;
  status: string;
  title: string;
  price: number | null;
  currency: string | null;
  pricePeriod: string | null;
  beds: number | null;
  baths: number | null;
  size: number | null;
  purpose: string;
  permitNumber: string | null;
  agentId: string | null;
  locationId: string | null;
  propertyTypeId: string | null;
  buildingName: string | null;
  descriptionHtml: string | null;
};

const compared = (d: ImportDraft, html: string | null) => ({
  title: d.title,
  price: d.price,
  currency: d.currency,
  pricePeriod: d.pricePeriod,
  beds: d.beds,
  baths: d.baths,
  size: d.size === null ? null : Number(d.size),
  purpose: d.purpose,
  permitNumber: d.permitNumber,
  agentId: d.agentId,
  locationId: d.locationId,
  propertyTypeId: d.propertyTypeId,
  buildingName: d.buildingName,
  descriptionHtml: html,
});

function differs(row: Existing, d: ImportDraft, html: string | null): boolean {
  const next = compared(d, html);
  return (Object.keys(next) as Array<keyof typeof next>).some((k) => {
    const a = row[k] ?? null;
    const b = next[k] ?? null;
    return typeof a === "number" || typeof b === "number" ? Number(a) !== Number(b) : a !== b;
  });
}

/** The item's location: the most specific name that is set up (Setup -> Locations). */
function withLocation(
  item: FeedItem,
  locations: Parameters<typeof matchByName>[1],
): Partial<Record<FieldKey, string>> {
  if (item.values.location) return item.values;
  for (const name of item.locations)
    if (matchByName(name, locations).length === 1) return { ...item.values, location: name };
  return item.values;
}

export type FeedRunResult = { runId: string | null; counts: FeedRunCounts; lines: FeedRunLine[] };

export async function runFeedSync(
  db: Db,
  input: {
    feedId: string;
    dryRun: boolean;
    trigger: "manual" | "schedule" | "upload";
    /** An uploaded file instead of the feed's address. */
    text?: string;
    actor: AuditActor;
    userId: string | null;
    fetcher?: typeof fetch;
  },
): Promise<FeedRunResult> {
  const started = Date.now();
  const [feed] = await db
    .select()
    .from(listingFeeds)
    .where(and(eq(listingFeeds.id, input.feedId), eq(listingFeeds.agencyId, currentAgencyId())));
  if (!feed) throw new Error("This feed no longer exists.");

  const [run] = input.dryRun
    ? [null]
    : await db
        .insert(listingFeedRuns)
        .values({ feedId: feed.id, trigger: input.trigger, startedBy: input.userId })
        .returning({ id: listingFeedRuns.id });
  const counts: FeedRunCounts = {
    total: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0,
    offMarket: 0,
  };
  const lines: FeedRunLine[] = [];
  const note = (line: FeedRunLine) => {
    if (lines.length < MAX_LINES) lines.push(line);
  };

  try {
    const text =
      input.text ??
      (feed.sourceUrl
        ? await fetchFeed(feed.sourceUrl, input.fetcher)
        : (() => {
            throw new Error("This feed has no address: upload its file instead.");
          })());
    const parsed = parseFeed(text, {
      adapter: feed.adapter,
      format: feed.format,
      itemPath: feed.itemPath,
      mapping: feed.mapping,
    });
    if (parsed.items.length === 0)
      throw new Error(parsed.problems[0] ?? "The feed has no listings.");

    const ctx = await loadImportContext(db);
    const existing = await db
      .select({
        id: properties.id,
        externalRef: properties.externalRef,
        status: properties.status,
        title: properties.title,
        price: properties.price,
        currency: properties.currency,
        pricePeriod: properties.pricePeriod,
        beds: properties.beds,
        baths: properties.baths,
        size: properties.size,
        purpose: properties.purpose,
        permitNumber: properties.permitNumber,
        agentId: properties.agentId,
        locationId: properties.locationId,
        propertyTypeId: properties.propertyTypeId,
        buildingName: properties.buildingName,
        descriptionHtml: properties.descriptionHtml,
      })
      .from(properties)
      .where(
        and(
          eq(properties.agencyId, currentAgencyId()),
          eq(properties.feedId, feed.id),
          isNull(properties.deletedAt),
        ),
      );
    const byRef = new Map(existing.map((e) => [e.externalRef ?? "", e]));
    const seen = new Set<string>();

    for (const [i, item] of parsed.items.entries()) {
      counts.total++;
      const ref = item.ref.trim();
      if (!ref) {
        counts.skipped++;
        note({ ref: `#${i + 1}`, action: "skip", reasons: ["It has no reference."] });
        continue;
      }
      if (seen.has(ref)) {
        counts.skipped++;
        note({ ref, action: "skip", reasons: ["The reference appears twice in the feed."] });
        continue;
      }
      seen.add(ref);
      const values = withLocation(item, ctx.locations);
      const columns = Object.keys(values) as FieldKey[];
      const check = checkRow(
        columns.map((k) => values[k] ?? ""),
        columns,
        ctx,
      );
      if (!check.draft || check.errors.length) {
        counts.skipped++;
        note({ ref, action: "skip", title: values.title, reasons: check.errors });
        continue;
      }
      const draft: ImportDraft = {
        ...check.draft,
        agentId: check.draft.agentId ?? feed.defaultAgentId,
        title: check.draft.title || values.title || ref,
      };
      const html = draft.description ? renderRichText(draft.description) : null;
      const row = byRef.get(ref);
      if (!row) {
        counts.created++;
        note({ ref, action: "create", title: draft.title, reasons: check.warnings });
        if (!input.dryRun)
          await db.transaction(async (tx) => {
            const made = await createImportedDraft(tx, draft, {
              actor: input.actor,
              userId: input.userId,
              line: i + 1,
            });
            await tx
              .update(properties)
              .set({ feedId: feed.id, externalRef: ref, source: "feed", descriptionHtml: html })
              .where(eq(properties.id, made.id));
          });
        continue;
      }
      const back = row.status === "off_market";
      if (!back && !differs(row, draft, html)) {
        counts.unchanged++;
        note({ ref, action: "unchanged", title: draft.title });
        continue;
      }
      counts.updated++;
      note({
        ref,
        action: "update",
        title: draft.title,
        reasons: [...(back ? ["Back in the feed: on the market again."] : []), ...check.warnings],
      });
      if (!input.dryRun)
        await db.transaction(async (tx) => {
          await updateFromDraft(tx, row.id, draft, html, input.userId);
          if (back)
            await changeStatus(tx, {
              id: row.id,
              next: "available",
              actor: input.actor,
              userId: input.userId,
            });
        });
    }

    // Listings the feed no longer has: off-market, never deleted.
    if (feed.offMarketMissing)
      for (const row of existing) {
        if (!row.externalRef || seen.has(row.externalRef)) continue;
        if (["off_market", "sold", "rented", "draft"].includes(row.status)) continue;
        counts.offMarket++;
        note({ ref: row.externalRef, action: "off_market", title: row.title });
        if (!input.dryRun)
          await db.transaction((tx) =>
            changeStatus(tx, {
              id: row.id,
              next: "off_market",
              actor: input.actor,
              userId: input.userId,
            }),
          );
      }

    // "Publish new listings": drafts from this feed go live once their photos are in.
    if (feed.publishNew && !input.dryRun)
      for (const row of existing.filter((e) => e.status === "draft"))
        await db.transaction((tx) =>
          changeStatus(tx, {
            id: row.id,
            next: "available",
            actor: input.actor,
            userId: input.userId,
          }),
        );

    if (run) await finish(db, feed.id, run.id, "succeeded", counts, lines, null, started);
    return { runId: run?.id ?? null, counts, lines };
  } catch (err) {
    const message = (err as Error).message;
    if (run) await finish(db, feed.id, run.id, "failed", counts, lines, message, started);
    throw err;
  }
}

async function finish(
  db: Db,
  feedId: string,
  runId: string,
  status: "succeeded" | "failed",
  counts: FeedRunCounts,
  lines: FeedRunLine[],
  error: string | null,
  started: number,
) {
  const now = new Date();
  await db
    .update(listingFeedRuns)
    .set({ status, counts, lines, error, finishedAt: now, durationMs: Date.now() - started })
    .where(eq(listingFeedRuns.id, runId));
  await db
    .update(listingFeeds)
    .set({ lastSyncAt: now, lastStatus: status === "succeeded" ? "ok" : error })
    .where(eq(listingFeeds.id, feedId));
}

/** The feed's version of a listing over the stored one (status and photos are left alone). */
async function updateFromDraft(
  tx: Tx,
  id: string,
  d: ImportDraft,
  html: string | null,
  userId: string | null,
) {
  await tx
    .update(properties)
    .set({
      title: d.title,
      purpose: d.purpose,
      completion: d.completion,
      propertyTypeId: d.propertyTypeId,
      locationId: d.locationId,
      buildingName: d.buildingName,
      addressLine: d.addressLine,
      ...(d.point ? { point: d.point } : {}),
      price: d.price,
      currency: d.currency,
      priceOnRequest: d.priceOnRequest,
      pricePeriod: d.pricePeriod,
      beds: d.beds,
      baths: d.baths,
      size: d.size,
      plotSize: d.plotSize,
      furnishing: d.furnishing,
      ...(d.description ? { description: d.description, descriptionHtml: html } : {}),
      permitNumber: d.permitNumber,
      agentId: d.agentId,
      ...(d.videoUrl ? { videoUrl: d.videoUrl } : {}),
      ...(d.tourUrl ? { tourUrl: d.tourUrl } : {}),
      searchText: await searchTextFor(tx, {
        locationId: d.locationId,
        projectId: null,
        propertyTypeId: d.propertyTypeId,
      }),
      updatedBy: userId,
    })
    .where(eq(properties.id, id));
  if (d.facilityIds.length) {
    await tx.delete(propertyFacilities).where(eq(propertyFacilities.propertyId, id));
    await tx
      .insert(propertyFacilities)
      .values(d.facilityIds.map((facilityId) => ({ propertyId: id, facilityId })));
  }
}
