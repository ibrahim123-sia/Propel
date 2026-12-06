import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { locations, propertyTypes } from "@/db/schema/master-data";
import { media } from "@/db/schema/media";
import { agents } from "@/db/schema/people";
import { properties, propertyMedia } from "@/db/schema/properties";
import { mediaUrl } from "@/features/media/queries";
import { searchableStatuses } from "@/features/properties/status";
import { loadSettings } from "@/features/settings/queries";
import { siteOrigin } from "@/features/site/url";
import { tags } from "@/lib/cache-tags";

/**
 * Export feeds (Phase 6): the agency's live listings in the XML formats portals pull from
 * (/feeds/property-finder.xml, /feeds/bayut.xml). Only what the site shows: no unit numbers,
 * no private notes. The permit number goes out when Settings -> Market uses permits.
 */

export type ExportListing = {
  reference: string;
  title: string;
  purpose: "sale" | "rent";
  completion: "ready" | "off_plan";
  type: string;
  city: string;
  community: string;
  subCommunity: string;
  building: string;
  price: number | null;
  currency: string;
  pricePeriod: "year" | "month" | null;
  beds: number | null;
  baths: number | null;
  sizeSqft: number | null;
  furnishing: string;
  descriptionHtml: string;
  permit: string;
  agentName: string;
  agentEmail: string;
  agentPhone: string;
  photos: string[];
  url: string;
  updatedAt: string;
};

const SQFT_PER_SQM = 10.7639;

export async function exportListings(): Promise<ExportListing[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.listings, tags.settings("market"));
  const db = await getDb();
  const market = await loadSettings("market", db);
  const parent = alias(locations, "parent");
  const grand = alias(locations, "grand");
  const rows = await db
    .select({
      id: properties.id,
      slug: properties.slug,
      reference: properties.reference,
      title: properties.title,
      purpose: properties.purpose,
      completion: properties.completion,
      type: propertyTypes.name,
      loc: locations.name,
      parentName: parent.name,
      grandName: grand.name,
      building: properties.buildingName,
      price: properties.price,
      currency: properties.currency,
      priceOnRequest: properties.priceOnRequest,
      pricePeriod: properties.pricePeriod,
      beds: properties.beds,
      baths: properties.baths,
      size: properties.size,
      furnishing: properties.furnishing,
      descriptionHtml: properties.descriptionHtml,
      permit: properties.permitNumber,
      agentName: agents.name,
      agentEmail: agents.email,
      agentPhone: agents.phone,
      updatedAt: properties.updatedAt,
    })
    .from(properties)
    .leftJoin(propertyTypes, eq(propertyTypes.id, properties.propertyTypeId))
    .leftJoin(locations, eq(locations.id, properties.locationId))
    .leftJoin(parent, eq(parent.id, locations.parentId))
    .leftJoin(grand, eq(grand.id, parent.parentId))
    .leftJoin(agents, eq(agents.id, properties.agentId))
    .where(
      and(
        eq(properties.agencyId, currentAgencyId()),
        isNull(properties.deletedAt),
        inArray(properties.status, [...searchableStatuses]),
      ),
    )
    .orderBy(asc(properties.reference));
  const ids = rows.map((r) => r.id);
  const photos = ids.length
    ? await db
        .select({ propertyId: propertyMedia.propertyId, key: media.r2Key })
        .from(propertyMedia)
        .innerJoin(media, eq(media.id, propertyMedia.mediaId))
        .where(and(inArray(propertyMedia.propertyId, ids), eq(propertyMedia.kind, "photo")))
        .orderBy(asc(propertyMedia.propertyId), asc(propertyMedia.sortOrder))
    : [];
  const byListing = new Map<string, string[]>();
  const origin = siteOrigin();
  for (const p of photos) {
    const list = byListing.get(p.propertyId) ?? [];
    list.push(`${origin}${mediaUrl(p.key)}`);
    byListing.set(p.propertyId, list);
  }
  return rows.map((r) => {
    // Location levels, most specific first: building/community, area, city.
    const chain = [r.loc, r.parentName, r.grandName].filter((x): x is string => !!x);
    const size = r.size === null ? null : Number(r.size);
    return {
      reference: r.reference,
      title: r.title,
      purpose: r.purpose,
      completion: r.completion,
      type: r.type ?? "",
      city: chain.at(-1) ?? "",
      community: chain.length >= 2 ? chain.at(-2)! : (chain[0] ?? ""),
      subCommunity: chain.length >= 3 ? chain[0]! : "",
      building: r.building ?? "",
      price: r.priceOnRequest ? null : r.price,
      currency: r.currency ?? market.baseCurrency.code,
      pricePeriod: r.pricePeriod,
      beds: r.beds,
      baths: r.baths,
      sizeSqft:
        size === null ? null : Math.round(market.areaUnit === "sqft" ? size : size * SQFT_PER_SQM),
      furnishing: r.furnishing ?? "",
      descriptionHtml: r.descriptionHtml ?? "",
      permit: market.permit.enabled ? (r.permit ?? "") : "",
      agentName: r.agentName ?? "",
      agentEmail: r.agentEmail ?? "",
      agentPhone: r.agentPhone ?? "",
      photos: byListing.get(r.id) ?? [],
      url: `${origin}/property/${r.slug}`,
      updatedAt: r.updatedAt.toISOString(),
    };
  });
}

const esc = (v: string | number | null | undefined) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
const cdata = (v: string) => `<![CDATA[${v.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
const plain = (html: string) =>
  html
    .replace(/<\/(p|li|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Property Finder's type codes, by the agency's type name. */
const pfCode = (type: string): string => {
  const t = type.toLowerCase();
  const pairs: Array<[RegExp, string]> = [
    [/penthouse/, "PH"],
    [/townhouse|town house/, "TH"],
    [/villa/, "VH"],
    [/duplex/, "DX"],
    [/hotel/, "HA"],
    [/land|plot/, "LP"],
    [/office/, "OF"],
    [/shop/, "SH"],
    [/retail/, "RE"],
    [/warehouse/, "WH"],
    [/building/, "WB"],
    [/apartment|flat|studio/, "AP"],
  ];
  return pairs.find(([re]) => re.test(t))?.[1] ?? "AP";
};

export function propertyFinderXml(items: ExportListing[]): string {
  const now = new Date().toISOString();
  const body = items
    .map((l) => {
      const rent = l.purpose === "rent";
      const price =
        l.price === null
          ? ""
          : rent
            ? `<price><${l.pricePeriod === "month" ? "monthly" : "yearly"}>${l.price}</${l.pricePeriod === "month" ? "monthly" : "yearly"}></price>`
            : `<price>${l.price}</price>`;
      return [
        `<property last_update="${esc(l.updatedAt)}">`,
        `<reference_number>${esc(l.reference)}</reference_number>`,
        l.permit ? `<permit_number>${esc(l.permit)}</permit_number>` : "",
        `<offering_type>R${rent ? "R" : "S"}</offering_type>`,
        `<property_type>${pfCode(l.type)}</property_type>`,
        price,
        l.price === null ? "<price_on_application>Yes</price_on_application>" : "",
        `<city>${cdata(l.city)}</city>`,
        `<community>${cdata(l.community)}</community>`,
        `<sub_community>${cdata(l.subCommunity)}</sub_community>`,
        `<property_name>${cdata(l.building)}</property_name>`,
        `<title_en>${cdata(l.title)}</title_en>`,
        `<description_en>${cdata(plain(l.descriptionHtml))}</description_en>`,
        l.sizeSqft !== null ? `<size>${l.sizeSqft}</size>` : "",
        l.beds !== null ? `<bedroom>${l.beds === 0 ? "studio" : l.beds}</bedroom>` : "",
        l.baths !== null ? `<bathroom>${l.baths}</bathroom>` : "",
        l.furnishing ? `<furnished>${esc(l.furnishing)}</furnished>` : "",
        `<completion_status>${l.completion === "off_plan" ? "off_plan" : "completed"}</completion_status>`,
        `<agent><name>${cdata(l.agentName)}</name><email>${esc(l.agentEmail)}</email><phone>${esc(l.agentPhone)}</phone></agent>`,
        `<photo>${l.photos.map((u) => `<url last_updated="${esc(l.updatedAt)}">${esc(u)}</url>`).join("")}</photo>`,
        `</property>`,
      ]
        .filter(Boolean)
        .join("");
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<list last_update="${now}" listing_count="${items.length}">\n${body}\n</list>\n`;
}

export function bayutXml(items: ExportListing[]): string {
  const body = items
    .map((l) =>
      [
        "<Property>",
        `<Property_Ref_No>${cdata(l.reference)}</Property_Ref_No>`,
        l.permit ? `<Permit_Number>${cdata(l.permit)}</Permit_Number>` : "",
        `<Property_purpose>${l.purpose === "rent" ? "Rent" : "Buy"}</Property_purpose>`,
        `<Property_Type>${cdata(l.type)}</Property_Type>`,
        `<Property_Status>live</Property_Status>`,
        `<City>${cdata(l.city)}</City>`,
        `<Locality>${cdata(l.community)}</Locality>`,
        `<Sub_Locality>${cdata(l.subCommunity)}</Sub_Locality>`,
        `<Tower_Name>${cdata(l.building)}</Tower_Name>`,
        `<Property_Title>${cdata(l.title)}</Property_Title>`,
        `<Property_Description>${cdata(plain(l.descriptionHtml))}</Property_Description>`,
        l.sizeSqft !== null ? `<Property_Size>${l.sizeSqft}</Property_Size>` : "",
        `<Property_Size_Unit>SQFT</Property_Size_Unit>`,
        l.beds !== null ? `<Bedrooms>${l.beds === 0 ? "Studio" : l.beds}</Bedrooms>` : "",
        l.baths !== null ? `<Bathrooms>${l.baths}</Bathrooms>` : "",
        l.price !== null ? `<Price>${l.price}</Price>` : "",
        l.purpose === "rent"
          ? `<Rent_Frequency>${l.pricePeriod === "month" ? "Monthly" : "Yearly"}</Rent_Frequency>`
          : "",
        l.furnishing ? `<Furnished>${cdata(l.furnishing)}</Furnished>` : "",
        `<Off_plan>${l.completion === "off_plan" ? "Yes" : "No"}</Off_plan>`,
        `<Listing_Agent>${cdata(l.agentName)}</Listing_Agent>`,
        `<Listing_Agent_Phone>${cdata(l.agentPhone)}</Listing_Agent_Phone>`,
        `<Listing_Agent_Email>${cdata(l.agentEmail)}</Listing_Agent_Email>`,
        `<Images>${l.photos.map((u) => `<Image>${cdata(u)}</Image>`).join("")}</Images>`,
        `<Last_Updated>${esc(l.updatedAt)}</Last_Updated>`,
        "</Property>",
      ]
        .filter(Boolean)
        .join(""),
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Properties>\n${body}\n</Properties>\n`;
}
