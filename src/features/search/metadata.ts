import "server-only";
import type { Metadata } from "next";
import { landingIndexable } from "@/features/seo/landing";
import { getSettings } from "@/features/settings/queries";
import { format } from "@/lib/i18n";
import { texts } from "@/lib/i18n/server";
import { countText, searchHeading } from "./labels";
import { countListings, searchLabels } from "./page-data";
import { hasExtraFilters, parseSearch, searchPath, type SearchFilters } from "./params";

type Params = Record<string, string | string[] | undefined>;

/**
 * Title, description, canonical and robots for a search page (08 §6): filtered combinations
 * and thin pages are not indexed; the canonical is the landing route.
 */
export async function searchMetadata(
  preset: Partial<Pick<SearchFilters, "purpose" | "completion" | "loc" | "type">>,
  searchParams: Promise<Params>,
): Promise<Metadata> {
  const f = parseSearch(await searchParams, preset);
  const [labels, count, seo, { search: t }] = await Promise.all([
    searchLabels(f),
    countListings(f),
    getSettings("seo"),
    texts(),
  ]);
  const heading = searchHeading(f, labels, t);
  const { path } = searchPath(f);
  const filtered = hasExtraFilters(f);
  // Area x type pages need their own minimum; every search page needs the thin-page one.
  const kind = path.split("/").length > 3 ? "type" : path.split("/").length === 3 ? "area" : "hub";
  const thin = !landingIndexable(kind, count, seo);
  const canonical = f.page > 1 && !filtered ? `${path}?page=${f.page}` : path;
  const description =
    count > 0
      ? format(t.meta.description, { heading, count: countText(count, t).toLowerCase() })
      : format(t.meta.descriptionNone, { heading });
  return {
    title: heading,
    description,
    alternates: { canonical },
    robots: filtered || thin || !seo.allowIndexing ? { index: false, follow: true } : undefined,
    openGraph: { title: heading, description, url: canonical },
  };
}
