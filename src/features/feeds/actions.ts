"use server";

import { and, desc, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import {
  feedAdapters,
  feedFormats,
  feedSchedules,
  listingFeedRuns,
  listingFeeds,
} from "@/db/schema/feeds";
import { importableKeys } from "@/features/properties/csv";
import { ActionError, adminAction } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { tags } from "@/lib/cache-tags";
import { genericRecords, parseFeed } from "./adapters";
import { fetchFeed, MAX_FEED_BYTES, runFeedSync } from "./sync";

/** Setup -> Listing feeds (Phase 6). */

const feedInput = z.object({
  id: z.uuid().nullable().default(null),
  name: z.string().trim().min(1, "Give the feed a name").max(80),
  adapter: z.enum(feedAdapters),
  format: z.enum(feedFormats).default("xml"),
  sourceUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => !v || /^https?:\/\//i.test(v), "The address must start with https://")
    .default(""),
  itemPath: z.string().trim().max(200).default(""),
  mapping: z
    .partialRecord(z.enum(["reference", ...importableKeys]), z.string().max(200))
    .default({}),
  schedule: z.enum(feedSchedules).default("daily"),
  offMarketMissing: z.boolean().default(true),
  defaultAgentId: z.uuid().nullable().default(null),
  publishNew: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

const own = (id: string) =>
  and(eq(listingFeeds.id, id), eq(listingFeeds.agencyId, currentAgencyId()));

export const saveFeed = adminAction(
  feedInput,
  { write: true, area: "setup" },
  async (input, ctx) => {
    const db = await getDb();
    const values = {
      name: input.name,
      adapter: input.adapter,
      format: input.adapter === "generic" ? input.format : ("xml" as const),
      sourceUrl: input.sourceUrl || null,
      itemPath: input.itemPath || null,
      mapping: Object.fromEntries(Object.entries(input.mapping).filter(([, v]) => v)),
      schedule: input.sourceUrl ? input.schedule : ("off" as const),
      offMarketMissing: input.offMarketMissing,
      defaultAgentId: input.defaultAgentId,
      publishNew: input.publishNew,
      isActive: input.isActive,
      updatedBy: ctx.user.id,
    };
    const [row] = input.id
      ? await db.update(listingFeeds).set(values).where(own(input.id)).returning()
      : await db
          .insert(listingFeeds)
          .values({ ...values, createdBy: ctx.user.id })
          .returning();
    if (!row) throw new ActionError("This feed no longer exists.", "NOT_FOUND");
    await writeAudit(db, {
      actor: ctx.actor,
      action: input.id ? "feed.update" : "feed.create",
      entityType: "listing_feed",
      entityId: row.id,
      after: { name: row.name, adapter: row.adapter, sourceUrl: row.sourceUrl },
    });
    return { id: row.id };
  },
);

export const deleteFeed = adminAction(
  z.object({ id: z.uuid() }),
  { write: true, area: "setup" },
  async ({ id }, ctx) => {
    const db = await getDb();
    // Its listings stay (they lose the link to the feed and are edited like any other).
    const [row] = await db
      .delete(listingFeeds)
      .where(own(id))
      .returning({ name: listingFeeds.name });
    if (!row) throw new ActionError("This feed no longer exists.", "NOT_FOUND");
    await writeAudit(db, {
      actor: ctx.actor,
      action: "feed.delete",
      entityType: "listing_feed",
      entityId: id,
      before: { name: row.name },
    });
    return { deleted: true };
  },
);

const fileText = z.string().max(MAX_FEED_BYTES, "That file is larger than 25 MB.").optional();

/**
 * The generic adapter's field list: the keys found in a sample of the file (from its address
 * or an uploaded copy), for the mapping screen.
 */
export const inspectFeedFile = adminAction(
  z.object({
    sourceUrl: z.string().trim().max(2000).default(""),
    text: fileText,
    format: z.enum(feedFormats),
    itemPath: z.string().trim().max(200).default(""),
  }),
  { area: "setup" },
  async ({ sourceUrl, text, format, itemPath }) => {
    let body = text;
    if (!body) {
      if (!sourceUrl)
        throw new ActionError("Enter the feed's address or upload its file.", "VALIDATION");
      try {
        body = await fetchFeed(sourceUrl);
      } catch (err) {
        throw new ActionError((err as Error).message, "VALIDATION");
      }
    }
    try {
      const { records, keys } = genericRecords(body, format, itemPath || null);
      return { count: records.length, keys, sample: records.slice(0, 3) };
    } catch (err) {
      throw new ActionError((err as Error).message, "VALIDATION");
    }
  },
);

/** A dry run (nothing is written) or a real sync, from the address or an uploaded file. */
export const syncFeed = adminAction(
  z.object({ id: z.uuid(), dryRun: z.boolean(), text: fileText }),
  { write: true, area: "setup" },
  async ({ id, dryRun, text }, ctx) => {
    const db = await getDb();
    try {
      const res = await runFeedSync(db, {
        feedId: id,
        dryRun,
        trigger: text ? "upload" : "manual",
        text,
        actor: ctx.actor,
        userId: ctx.user.id,
      });
      if (!dryRun) {
        updateTag(tags.listings);
        updateTag(tags.search);
      }
      return res;
    } catch (err) {
      throw new ActionError((err as Error).message, "VALIDATION");
    }
  },
);

/** The feed's last runs, newest first. */
export const feedRuns = adminAction(
  z.object({ id: z.uuid() }),
  { area: "setup" },
  async ({ id }) => {
    const db = await getDb();
    const runs = await db
      .select()
      .from(listingFeedRuns)
      .where(and(eq(listingFeedRuns.feedId, id), eq(listingFeedRuns.agencyId, currentAgencyId())))
      .orderBy(desc(listingFeedRuns.startedAt))
      .limit(20);
    return {
      runs: runs.map((r) => ({
        id: r.id,
        trigger: r.trigger,
        status: r.status,
        counts: r.counts,
        lines: r.lines,
        error: r.error,
        startedAt: r.startedAt.toISOString(),
        durationMs: r.durationMs,
      })),
    };
  },
);

/** Checks a pasted sample without saving anything (the mapping screen's preview). */
export const previewFeedItems = adminAction(
  z.object({
    text: z.string().max(MAX_FEED_BYTES),
    adapter: z.enum(feedAdapters),
    format: z.enum(feedFormats),
    itemPath: z.string().max(200).default(""),
    mapping: z.record(z.string(), z.string()).default({}),
  }),
  { area: "setup" },
  async (input) => {
    try {
      const parsed = parseFeed(input.text, { ...input, itemPath: input.itemPath || null });
      return {
        count: parsed.items.length,
        problems: parsed.problems,
        items: parsed.items.slice(0, 5),
      };
    } catch (err) {
      throw new ActionError((err as Error).message, "VALIDATION");
    }
  },
);
