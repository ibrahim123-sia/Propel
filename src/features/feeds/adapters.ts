import { XMLParser } from "fast-xml-parser";
import type { FeedAdapter, FeedFormat } from "@/db/schema/feeds";
import type { FieldKey } from "@/features/properties/csv";

/**
 * Listing feed adapters (Phase 6): each turns a portal's or CRM's export into the same rows
 * the CSV import checks (features/properties/csv.ts), keyed by the feed's own reference. A
 * new portal is one more adapter here. Client-safe (the admin previews mappings with it).
 */

export type FeedValues = Partial<Record<FieldKey, string>>;
export type FeedItem = {
  ref: string;
  values: FeedValues;
  /** Location names from the most to the least specific: the first one set up is used. */
  locations: string[];
};
export type ParsedFeed = { items: FeedItem[]; problems: string[] };

export type FeedConfig = {
  adapter: FeedAdapter;
  format: FeedFormat;
  itemPath: string | null;
  mapping: Record<string, string>;
};

export const adapterLabels: Record<FeedAdapter, string> = {
  property_finder: "Property Finder (XML)",
  bayut: "Bayut / dubizzle (XML)",
  generic: "Other portal or CRM (XML, JSON or CSV)",
};

/* Reading values -------------------------------------------------------------------------- */

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
});

/** Text of an XML or JSON value: a string, a number, or a node's text. */
export function textOf(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.map(textOf).filter(Boolean).join(", ");
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("#text" in o) return textOf(o["#text"]);
    if ("__cdata" in o) return textOf(o.__cdata);
  }
  return "";
}

export const listOf = (v: unknown): unknown[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

/** A value by dot path ("agent.email", "photos.photo"); case-insensitive keys. */
export function pick(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split(".").filter(Boolean)) {
    if (Array.isArray(cur)) cur = cur[0];
    if (!cur || typeof cur !== "object") return undefined;
    const o = cur as Record<string, unknown>;
    const key =
      part in o ? part : Object.keys(o).find((k) => k.toLowerCase() === part.toLowerCase());
    cur = key === undefined ? undefined : o[key];
  }
  return cur;
}

function urlsOf(v: unknown): string[] {
  const out: string[] = [];
  const walk = (x: unknown) => {
    if (typeof x === "string") {
      for (const u of x.split(/[\s,|]+/)) if (/^https?:\/\//i.test(u)) out.push(u);
    } else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk(v);
  return [...new Set(out)];
}

function parseXml(text: string): unknown {
  try {
    return xml.parse(text);
  } catch (err) {
    throw new Error(`The feed is not valid XML: ${(err as Error).message}`);
  }
}

const clean = (values: FeedValues): FeedValues =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v && v.trim())) as FeedValues;

/* Property Finder ------------------------------------------------------------------------- */

/** Property Finder's property type codes. */
const pfTypes: Record<string, string> = {
  AP: "Apartment",
  VH: "Villa",
  TH: "Townhouse",
  PH: "Penthouse",
  HA: "Hotel apartment",
  DX: "Duplex",
  LP: "Land",
  BU: "Bulk units",
  FF: "Full floor",
  HF: "Half floor",
  BW: "Bungalow",
  CD: "Compound",
  OF: "Office",
  RE: "Retail",
  SH: "Shop",
  SR: "Showroom",
  WH: "Warehouse",
  FA: "Factory",
  WB: "Whole building",
  ST: "Staff accommodation",
  LC: "Labour camp",
  BC: "Business centre",
  CW: "Co-working space",
};

function propertyFinder(text: string): ParsedFeed {
  const doc = parseXml(text);
  const rows = listOf(pick(doc, "list.property"));
  const problems: string[] = [];
  if (rows.length === 0) problems.push("No <property> entries under <list> were found.");
  const items = rows.map((p): FeedItem => {
    const offering = textOf(pick(p, "offering_type")).toUpperCase();
    const rent = offering.endsWith("R");
    const priceNode = pick(p, "price");
    const yearly = textOf(pick(priceNode, "yearly"));
    const monthly = textOf(pick(priceNode, "monthly"));
    const price = rent ? yearly || monthly || textOf(priceNode) : textOf(priceNode);
    const code = textOf(pick(p, "property_type")).toUpperCase();
    const geo = textOf(pick(p, "geopoints"));
    const completion = textOf(pick(p, "completion_status")).toLowerCase();
    return {
      ref: textOf(pick(p, "reference_number")),
      locations: [
        textOf(pick(p, "property_name")),
        textOf(pick(p, "sub_community")),
        textOf(pick(p, "community")),
        textOf(pick(p, "city")),
      ].filter(Boolean),
      values: clean({
        title: textOf(pick(p, "title_en")) || textOf(pick(p, "title")),
        purpose: rent ? "rent" : "sale",
        completion: completion.includes("off") ? "off plan" : completion ? "ready" : "",
        property_type: pfTypes[code] ?? code,
        building: textOf(pick(p, "property_name")),
        price,
        rent_period: rent ? (yearly || !monthly ? "year" : "month") : "",
        price_on_request: /^(yes|true|1)$/i.test(textOf(pick(p, "price_on_application")))
          ? "yes"
          : "",
        beds: /^studio$/i.test(textOf(pick(p, "bedroom"))) ? "0" : textOf(pick(p, "bedroom")),
        baths: textOf(pick(p, "bathroom")),
        size_sqft: textOf(pick(p, "size")),
        furnishing: textOf(pick(p, "furnished")),
        description: textOf(pick(p, "description_en")) || textOf(pick(p, "description")),
        permit_number: textOf(pick(p, "permit_number")),
        agent: textOf(pick(p, "agent.email")) || textOf(pick(p, "agent.name")),
        photo_urls: urlsOf(pick(p, "photo")).join("\n"),
        coordinates: geo.includes(",") ? geo : "",
        video_url: textOf(pick(p, "video_tour_url")),
        tour_url: textOf(pick(p, "view360")),
      }),
    };
  });
  return { items, problems };
}

/* Bayut / dubizzle ------------------------------------------------------------------------ */

function bayut(text: string): ParsedFeed {
  const doc = parseXml(text);
  const rows = listOf(pick(doc, "Properties.Property") ?? pick(doc, "properties.property"));
  const problems: string[] = [];
  if (rows.length === 0) problems.push("No <Property> entries under <Properties> were found.");
  const items = rows.map((p): FeedItem => {
    const purpose = textOf(pick(p, "Property_purpose") || pick(p, "Ad_Type")).toLowerCase();
    const rent = purpose.startsWith("rent");
    const unit = textOf(pick(p, "Property_Size_Unit")).toLowerCase();
    const size = textOf(pick(p, "Property_Size") || pick(p, "Unit_Builtup_Area"));
    const frequency = textOf(pick(p, "Rent_Frequency")).toLowerCase();
    return {
      ref: textOf(pick(p, "Property_Ref_No")),
      locations: [
        textOf(pick(p, "Tower_Name")),
        textOf(pick(p, "Sub_Locality")),
        textOf(pick(p, "Locality")),
        textOf(pick(p, "City")),
      ].filter(Boolean),
      values: clean({
        title: textOf(pick(p, "Property_Title")),
        purpose: rent ? "rent" : "sale",
        completion: /^(yes|true|1)$/i.test(textOf(pick(p, "Off_plan"))) ? "off plan" : "ready",
        property_type: textOf(pick(p, "Property_Type") || pick(p, "Unit_Type")),
        building: textOf(pick(p, "Tower_Name")),
        price: textOf(pick(p, "Price")),
        rent_period: rent ? (frequency.startsWith("month") ? "month" : "year") : "",
        beds: /^studio$/i.test(textOf(pick(p, "Bedrooms"))) ? "0" : textOf(pick(p, "Bedrooms")),
        baths: textOf(pick(p, "Bathrooms") || pick(p, "No_of_Bathroom")),
        ...(unit.includes("m") && !unit.includes("ft") ? { size_sqm: size } : { size_sqft: size }),
        furnishing: textOf(pick(p, "Furnished")),
        description: textOf(pick(p, "Property_Description") || pick(p, "Web_Remarks")),
        permit_number: textOf(pick(p, "Permit_Number")),
        agent: textOf(pick(p, "Listing_Agent_Email")) || textOf(pick(p, "Listing_Agent")),
        photo_urls: urlsOf(pick(p, "Images")).join("\n"),
        facilities: listOf(pick(p, "Features.Feature")).map(textOf).filter(Boolean).join(", "),
      }),
    };
  });
  return { items, problems };
}

/* Generic: any XML, JSON or CSV with a field mapping ------------------------------------- */

/** CSV with quotes and commas inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** The generic adapter's records (objects keyed by source field) and their keys. */
export function genericRecords(
  text: string,
  format: FeedFormat,
  itemPath: string | null,
): { records: Array<Record<string, unknown>>; keys: string[] } {
  let records: unknown[];
  if (format === "csv") {
    const [header = [], ...rows] = parseCsv(text.replace(/^﻿/, ""));
    const keys = header.map((h) => h.trim());
    records = rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? ""])));
  } else {
    let doc: unknown;
    if (format === "json") {
      try {
        doc = JSON.parse(text);
      } catch (err) {
        throw new Error(`The feed is not valid JSON: ${(err as Error).message}`);
      }
    } else doc = parseXml(text);
    const at = itemPath?.trim() ? pick(doc, itemPath.trim()) : doc;
    records = listOf(at);
  }
  const objects = records.filter((r): r is Record<string, unknown> => !!r && typeof r === "object");
  const keys = new Set<string>();
  const walk = (o: unknown, prefix: string, depth: number) => {
    if (!o || typeof o !== "object" || Array.isArray(o) || depth > 2) return;
    for (const [k, v] of Object.entries(o)) {
      const path = prefix ? `${prefix}.${k}` : k;
      keys.add(path);
      walk(v, path, depth + 1);
    }
  };
  objects.slice(0, 20).forEach((o) => walk(o, "", 0));
  return { records: objects, keys: [...keys] };
}

function generic(text: string, config: FeedConfig): ParsedFeed {
  const { records } = genericRecords(text, config.format, config.itemPath);
  const problems: string[] = [];
  if (records.length === 0)
    problems.push(
      config.format === "csv"
        ? "The file has no rows under its header."
        : "No listings were found at the item path. Check where the listings are in the file.",
    );
  const refKey = config.mapping.reference;
  if (!refKey) problems.push("Map the field that holds each listing's reference.");
  const items = records.map((r): FeedItem => {
    const values: FeedValues = {};
    for (const [field, source] of Object.entries(config.mapping)) {
      if (!source || field === "reference") continue;
      const v = pick(r, source);
      values[field as FieldKey] = field === "photo_urls" ? urlsOf(v).join("\n") : textOf(v);
    }
    return {
      ref: refKey ? textOf(pick(r, refKey)) : "",
      locations: values.location ? [values.location] : [],
      values: clean(values),
    };
  });
  return { items, problems };
}

/** A feed's listings by the adapter it uses. Throws when the file cannot be read at all. */
export function parseFeed(text: string, config: FeedConfig): ParsedFeed {
  if (config.adapter === "property_finder") return propertyFinder(text);
  if (config.adapter === "bayut") return bayut(text);
  return generic(text, config);
}
