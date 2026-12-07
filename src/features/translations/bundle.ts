import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { pages } from "@/db/schema/cms";
import { areaGuides, faqs, menus, posts, type MenuItem } from "@/db/schema/content";
import { projects } from "@/db/schema/projects";
import { properties } from "@/db/schema/properties";
import { contentTranslations } from "@/db/schema/translations";
import { writeTranslation } from "./admin";
import type { TranslatableType, TranslationValues } from "./registry";

/**
 * Translations by what an item is, not by its id (a listing's reference, a post's slug, a
 * section's place on its page), so they can be saved to a file and put back on a fresh copy
 * of the same content: the demo's nightly reset brings its Arabic back this way.
 */

export type TranslationBundle = {
  locale: string;
  items: Array<{ type: TranslatableType; key: string; values: TranslationValues }>;
};

type Item = { id: string; key: string; sectionIds?: string[]; menuIds?: string[] };

/** Menu item ids in order ("0", "0.1" by place). */
function menuPlaces(items: MenuItem[], prefix = ""): Array<[string, string]> {
  return items.flatMap((item, i) => {
    const place = prefix ? `${prefix}.${i}` : String(i);
    return [[item.id, place] as [string, string], ...menuPlaces(item.children ?? [], place)];
  });
}

async function itemsOf(db: DbOrTx, type: TranslatableType): Promise<Item[]> {
  const agency = currentAgencyId();
  switch (type) {
    case "property": {
      // By title, then which one of that title in the order they were added: references
      // keep counting up after a reset, titles do not.
      const rows = await db
        .select({ id: properties.id, title: properties.title })
        .from(properties)
        .where(and(eq(properties.agencyId, agency), isNull(properties.deletedAt)))
        .orderBy(asc(properties.createdAt), asc(properties.reference));
      const seen = new Map<string, number>();
      return rows.map((r) => {
        const n = (seen.get(r.title) ?? 0) + 1;
        seen.set(r.title, n);
        return { id: r.id, key: n === 1 ? r.title : `${r.title} #${n}` };
      });
    }
    case "post":
      return db
        .select({ id: posts.id, key: posts.slug })
        .from(posts)
        .where(and(eq(posts.agencyId, agency), isNull(posts.deletedAt)));
    case "area_guide":
      return db
        .select({ id: areaGuides.id, key: areaGuides.slug })
        .from(areaGuides)
        .where(and(eq(areaGuides.agencyId, agency), isNull(areaGuides.deletedAt)));
    case "faq":
      return db
        .select({ id: faqs.id, key: faqs.question })
        .from(faqs)
        .where(eq(faqs.agencyId, agency));
    case "menu":
      return (
        await db
          .select({ id: menus.id, key: menus.location, items: menus.items })
          .from(menus)
          .where(eq(menus.agencyId, agency))
      ).map((r) => ({ id: r.id, key: r.key, menuIds: menuPlaces(r.items).map(([id]) => id) }));
    case "page":
      return (
        await db
          .select({ id: pages.id, key: pages.slug, sections: pages.sections })
          .from(pages)
          .where(and(eq(pages.agencyId, agency), isNull(pages.deletedAt)))
      ).map((r) => ({ id: r.id, key: r.key, sectionIds: r.sections.map((s) => s.id) }));
    case "project":
      return db
        .select({ id: projects.id, key: projects.slug })
        .from(projects)
        .where(eq(projects.agencyId, agency));
    case "names":
      return [{ id: agency, key: "names" }];
  }
}

/** Map keys that name an id ("<section id>.<path>", "<menu item id>") by place instead. */
function byPlace(item: Item, values: TranslationValues): TranslationValues {
  const out: TranslationValues = { ...values };
  if (item.sectionIds && typeof values.texts === "object") {
    out.texts = Object.fromEntries(
      Object.entries(values.texts).flatMap(([k, v]) => {
        const dot = k.indexOf(".");
        const i = item.sectionIds!.indexOf(dot > 0 ? k.slice(0, dot) : k);
        return i < 0 ? [] : [[`${i}${dot > 0 ? k.slice(dot) : ""}`, v]];
      }),
    );
  }
  if (item.menuIds && typeof values.labels === "object")
    out.labels = Object.fromEntries(
      Object.entries(values.labels).flatMap(([id, v]) => {
        const i = item.menuIds!.indexOf(id);
        return i < 0 ? [] : [[String(i), v]];
      }),
    );
  return out;
}

function byId(item: Item, values: TranslationValues): TranslationValues {
  const out: TranslationValues = { ...values };
  if (item.sectionIds && typeof values.texts === "object")
    out.texts = Object.fromEntries(
      Object.entries(values.texts).flatMap(([k, v]) => {
        const dot = k.indexOf(".");
        const id = item.sectionIds![Number(dot > 0 ? k.slice(0, dot) : k)];
        return id ? [[`${id}${dot > 0 ? k.slice(dot) : ""}`, v]] : [];
      }),
    );
  if (item.menuIds && typeof values.labels === "object")
    out.labels = Object.fromEntries(
      Object.entries(values.labels).flatMap(([i, v]) => {
        const id = item.menuIds![Number(i)];
        return id ? [[id, v]] : [];
      }),
    );
  return out;
}

const TYPES: TranslatableType[] = [
  "property",
  "post",
  "area_guide",
  "faq",
  "menu",
  "page",
  "project",
  "names",
];

/** Every saved translation in a language, by what each item is. */
export async function exportTranslations(db: DbOrTx, locale: string): Promise<TranslationBundle> {
  const rows = await db
    .select()
    .from(contentTranslations)
    .where(
      and(
        eq(contentTranslations.agencyId, currentAgencyId()),
        eq(contentTranslations.locale, locale),
      ),
    );
  const items: TranslationBundle["items"] = [];
  for (const type of TYPES) {
    for (const item of await itemsOf(db, type)) {
      const values: TranslationValues = {};
      for (const r of rows)
        if (r.entityType === type && r.entityId === item.id) values[r.field] = r.value;
      if (Object.keys(values).length)
        items.push({ type, key: item.key, values: byPlace(item, values) });
    }
  }
  return { locale, items };
}

/** Puts a bundle's translations on the matching items (ones not found are left out). */
export async function importTranslations(
  db: DbOrTx,
  bundle: TranslationBundle,
): Promise<{ written: number; missing: number; missingKeys: string[] }> {
  let written = 0;
  let missing = 0;
  const missingKeys: string[] = [];
  const cache = new Map<TranslatableType, Item[]>();
  for (const entry of bundle.items) {
    const list = cache.get(entry.type) ?? (await itemsOf(db, entry.type));
    cache.set(entry.type, list);
    const item = list.find((i) => i.key === entry.key);
    if (!item) {
      missing++;
      missingKeys.push(`${entry.type}:${entry.key}`);
      continue;
    }
    await writeTranslation(db, {
      type: entry.type,
      id: item.id,
      locale: bundle.locale,
      values: byId(item, entry.values),
      aiFields: Object.keys(entry.values),
      actorId: null,
    });
    written++;
  }
  return { written, missing, missingKeys };
}

export { TYPES as bundleTypes };
