import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { tags } from "@/lib/cache-tags";
import { translationsOf, withNames } from "@/features/translations/queries";
import { currentLocale } from "@/lib/i18n/server";
import { buildSiteMenus } from "./queries";
import type { SiteMenus } from "./schema";

/**
 * Menus for the site header, phone menu and footer (cached: part of every page's static
 * shell). Saving a menu expires `menus`; renaming or unpublishing a linked page, project,
 * area guide or category expires that content's tag.
 */
export async function getSiteMenus(): Promise<SiteMenus> {
  return withNames(await getSiteMenusInEnglish());
}

async function getSiteMenusInEnglish(): Promise<SiteMenus> {
  "use cache";
  cacheLife("hours");
  cacheTag(
    tags.menus,
    tags.pages,
    tags.projects,
    tags.locations,
    tags.areaGuides,
    tags.posts,
    tags.settings("modules"),
    tags.translations,
  );
  // The page's language is part of this cache entry (a root param).
  const locale = await currentLocale();
  const translated = await translationsOf("menu", locale);
  const labels: Record<string, string> = {};
  for (const v of Object.values(translated))
    if (v.labels && typeof v.labels === "object") Object.assign(labels, v.labels);
  return buildSiteMenus(await getDb(), labels);
}
