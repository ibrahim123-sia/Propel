import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { contentTranslations } from "@/db/schema/translations";
import { log } from "@/lib/log";
import { defaultLocale, type SiteLocale } from "@/lib/i18n/locales";
import { getSettings } from "@/features/settings/queries";
import type { SettingGroup } from "@/db/schema/system";
import type { SettingsOf } from "@/features/settings/schema";
import { tags } from "@/lib/cache-tags";
import {
  swapNames,
  withSectionTexts,
  type TranslatableType,
  type TranslationValues,
} from "./registry";

/**
 * Every translation of one kind of content in one language, by item id (cached; saving a
 * translation expires it). English never reads the table.
 */
export async function translationsOf(
  type: TranslatableType,
  locale: SiteLocale,
): Promise<Record<string, TranslationValues>> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.translations);
  if (locale === defaultLocale) return {};
  try {
    const db = await getDb();
    const rows = await db
      .select({
        entityId: contentTranslations.entityId,
        field: contentTranslations.field,
        value: contentTranslations.value,
      })
      .from(contentTranslations)
      .where(
        and(
          eq(contentTranslations.agencyId, currentAgencyId()),
          eq(contentTranslations.entityType, type),
          eq(contentTranslations.locale, locale),
        ),
      );
    const out: Record<string, TranslationValues> = {};
    for (const r of rows) (out[r.entityId] ??= {})[r.field] = r.value;
    return out;
  } catch (err) {
    // Before the migration has run the table does not exist: show English.
    log("warn", "translations.read_failed", { type, error: (err as Error).message });
    return {};
  }
}

/**
 * The page's language, loaded only when asked: these loaders also run in scripts and tests,
 * where there is no page (and no root params), and then show English.
 */
async function pageLocale(): Promise<SiteLocale> {
  try {
    return await (await import("@/lib/i18n/server")).currentLocale();
  } catch {
    return defaultLocale;
  }
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const map = (v: unknown): Record<string, string> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};

/**
 * Items in the page's language: `apply` gets each item's translated fields (strings that are
 * empty are left out, so the English shows). English pages get the items as they are.
 */
export async function localized<T extends { id: string }>(
  type: TranslatableType,
  items: T[],
  apply: (
    item: T,
    t: { text: (field: string) => string | null; map: (field: string) => Record<string, string> },
  ) => T,
): Promise<T[]> {
  const locale = await pageLocale();
  if (locale === defaultLocale || items.length === 0) return items;
  const all = await translationsOf(type, locale);
  return items.map((item) => {
    const values = all[item.id];
    if (!values) return item;
    return apply(item, { text: (f) => str(values[f]), map: (f) => map(values[f]) });
  });
}

/** One item in the page's language (see localized). */
export async function localizedOne<T extends { id: string }>(
  type: TranslatableType,
  item: T,
  apply: Parameters<typeof localized<T>>[2],
): Promise<T> {
  return (await localized(type, [item], apply))[0]!;
}

/* Content kinds ---------------------------------------------------------------------------- */

const htmlText = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A listing's title, description and highlights in the page's language. */
export function localizeListing<
  T extends {
    id: string;
    title: string;
    descriptionHtml: string | null;
    descriptionText: string;
    highlights: string[];
  },
>(listing: T): Promise<T> {
  return localizedOne("property", listing, (l, t) => {
    const html = t.text("descriptionHtml");
    const highlights = t.text("highlights");
    return {
      ...l,
      title: t.text("title") ?? l.title,
      ...(html ? { descriptionHtml: html, descriptionText: htmlText(html) } : {}),
      ...(highlights
        ? {
            highlights: highlights
              .split("\n")
              .map((h) => h.trim())
              .filter(Boolean),
          }
        : {}),
    };
  });
}

/** Translated listing titles by id, for listing cards (see CardContext.titles). */
export async function listingTitles(): Promise<Record<string, string> | undefined> {
  const locale = await pageLocale();
  if (locale === defaultLocale) return undefined;
  const all = await translationsOf("property", locale);
  const out: Record<string, string> = {};
  for (const [id, v] of Object.entries(all)) if (str(v.title)) out[id] = v.title as string;
  return Object.keys(out).length ? out : undefined;
}

/** A builder page's title and section texts in the page's language. */
export function localizePage<
  T extends { id: string; title: string; sections: Array<{ id: string }> },
>(page: T): Promise<T> {
  return localizedOne("page", page, (p, t) => ({
    ...p,
    title: t.text("title") ?? p.title,
    sections: withSectionTexts(p.sections, t.map("texts")),
  }));
}

type Segment = { kind: "html"; html: string } | { kind: "property"; propertyId: string };

/** A blog post (or its card) in the page's language; a translated body replaces the English. */
export function localizePosts<
  T extends { id: string; title: string; excerpt: string | null; segments?: Segment[] },
>(posts: T[]): Promise<T[]> {
  return localized("post", posts, (p, t) => {
    const body = t.text("bodyHtml");
    return {
      ...p,
      title: t.text("title") ?? p.title,
      excerpt: t.text("excerpt") ?? p.excerpt,
      ...(body && p.segments ? { segments: [{ kind: "html", html: body } as Segment] } : {}),
    };
  });
}

/** FAQs in the page's language. */
export function localizeFaqs<
  T extends { id: string; question: string; answerHtml: string; answerText?: string },
>(faqs: T[]): Promise<T[]> {
  return localized("faq", faqs, (f, t) => {
    const answer = t.text("answerHtml");
    return {
      ...f,
      question: t.text("question") ?? f.question,
      ...(answer
        ? {
            answerHtml: answer,
            ...(f.answerText !== undefined ? { answerText: htmlText(answer) } : {}),
          }
        : {}),
    };
  });
}

/** An area guide (or its card) in the page's language, with its own FAQs. */
export async function localizeGuides<
  T extends {
    id: string;
    title: string;
    intro: string | null;
    segments?: Segment[];
    faqs?: Array<{ id: string; question: string; answerHtml: string }>;
    related?: Array<{ id: string; title: string; excerpt: string | null }>;
  },
>(guides: T[]): Promise<T[]> {
  const out = await localized("area_guide", guides, (g, t) => {
    const body = t.text("bodyHtml");
    return {
      ...g,
      title: t.text("title") ?? g.title,
      intro: t.text("intro") ?? g.intro,
      ...(body && g.segments ? { segments: [{ kind: "html", html: body } as Segment] } : {}),
    };
  });
  return Promise.all(
    out.map(async (g) => ({
      ...g,
      ...(g.faqs ? { faqs: await localizeFaqs(g.faqs) } : {}),
      ...(g.related ? { related: await localizePosts(g.related) } : {}),
    })),
  );
}

/* Names ------------------------------------------------------------------------------------ */

/** The "names" glossary in a language: English name -> translation (empty for English). */
export async function namesGlossary(locale?: SiteLocale): Promise<Record<string, string>> {
  const l = locale ?? (await pageLocale());
  if (l === defaultLocale) return {};
  const all = await translationsOf("names", l);
  return Object.fromEntries(
    Object.entries(map(all[currentAgencyId()]?.names)).filter(([, v]) => str(v)),
  );
}

/**
 * Site data with its names (areas, types, facilities, badges, places, photo texts) in the
 * page's language. English pages, and languages without names, get the data as it is.
 */
export async function withNames<T>(value: T): Promise<T> {
  const glossary = await namesGlossary();
  return Object.keys(glossary).length ? swapNames(value, glossary) : value;
}

/** A settings group for the public site, with its texts in the page's language (names glossary). */
export async function siteSettings<G extends SettingGroup>(group: G): Promise<SettingsOf<G>> {
  return withNames(await getSettings(group));
}

/** A project's description in the page's language. */
export function localizeProject<T extends { id: string; descriptionHtml: string | null }>(
  project: T,
): Promise<T> {
  return localizedOne("project", project, (p, t) => ({
    ...p,
    descriptionHtml: t.text("descriptionHtml") ?? p.descriptionHtml,
  }));
}
