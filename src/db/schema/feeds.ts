import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { agencyColumn, baseColumns, idColumn } from "./_common";
import { agents } from "./people";

/**
 * Listing feeds (Phase 6): portal or CRM exports the agency imports from, on a schedule or
 * when asked. Listings keep the feed's own reference (properties.feedId + externalRef), so a
 * sync updates them instead of adding copies.
 */
export const feedAdapters = ["property_finder", "bayut", "generic"] as const;
export const feedFormats = ["xml", "json", "csv"] as const;
export const feedSchedules = ["daily", "off"] as const;

export type FeedAdapter = (typeof feedAdapters)[number];
export type FeedFormat = (typeof feedFormats)[number];

export const listingFeeds = pgTable(
  "listing_feeds",
  {
    ...baseColumns(),
    name: text().notNull(),
    adapter: text({ enum: feedAdapters }).notNull(),
    /** For the generic adapter; portal adapters read XML. */
    format: text({ enum: feedFormats }).notNull().default("xml"),
    /** Where the feed is fetched from; empty for feeds imported from an uploaded file. */
    sourceUrl: text(),
    /** Generic adapter: where the listings are ("listings.listing") and field -> source key. */
    itemPath: text(),
    mapping: jsonb().$type<Record<string, string>>().notNull().default({}),
    schedule: text({ enum: feedSchedules }).notNull().default("daily"),
    /** Listings no longer in the feed go off-market (never deleted). */
    offMarketMissing: boolean().notNull().default(true),
    /** Listings whose agent is not found go to this agent. */
    defaultAgentId: uuid().references(() => agents.id, { onDelete: "set null" }),
    /** New listings publish straight away, or wait as drafts for a person. */
    publishNew: boolean().notNull().default(false),
    isActive: boolean().notNull().default(true),
    lastSyncAt: timestamp({ withTimezone: true }),
    lastStatus: text(),
  },
  (t) => [index("listing_feeds_agency_idx").on(t.agencyId)],
);

export type FeedRunCounts = {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  offMarket: number;
};

export type FeedRunLine = {
  ref: string;
  action: "create" | "update" | "unchanged" | "skip" | "off_market";
  title?: string;
  reasons?: string[];
};

/** One sync (or dry run) of a feed, with what happened to each listing. */
export const listingFeedRuns = pgTable(
  "listing_feed_runs",
  {
    id: idColumn(),
    agencyId: agencyColumn(),
    feedId: uuid()
      .notNull()
      .references(() => listingFeeds.id, { onDelete: "cascade" }),
    dryRun: boolean().notNull().default(false),
    trigger: text().notNull().default("manual"),
    status: text().notNull().default("running"),
    counts: jsonb().$type<FeedRunCounts>(),
    lines: jsonb().$type<FeedRunLine[]>().notNull().default([]),
    error: text(),
    durationMs: integer(),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
    startedBy: uuid(),
  },
  (t) => [index("listing_feed_runs_feed_idx").on(t.feedId, t.startedAt)],
);
