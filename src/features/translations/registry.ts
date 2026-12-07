/**
 * What can be translated (Phase 3.4): the agency's content shown on the public site. English
 * stays in each item's own table; translations live in content_translations, one row per item,
 * language and field. Client-safe.
 */

export type FieldKind =
  /** One line of text. */
  | "text"
  /** Several lines or paragraphs (plain text). */
  | "long"
  /** Rich text as HTML (the site shows it as written; tags are kept). */
  | "html"
  /** One entry per line (listing highlights). */
  | "lines"
  /** Many short texts by their place (menu labels, page section texts). */
  | "map";

export type TranslatableType =
  "property" | "post" | "area_guide" | "faq" | "menu" | "page" | "project" | "names";

export const translatable: Record<
  TranslatableType,
  { label: string; fields: Record<string, { label: string; kind: FieldKind }> }
> = {
  property: {
    label: "Listings",
    fields: {
      title: { label: "Title", kind: "text" },
      descriptionHtml: { label: "Description", kind: "html" },
      highlights: { label: "Highlights (one per line)", kind: "lines" },
    },
  },
  post: {
    label: "Blog posts",
    fields: {
      title: { label: "Title", kind: "text" },
      excerpt: { label: "Excerpt", kind: "long" },
      bodyHtml: { label: "Body", kind: "html" },
    },
  },
  area_guide: {
    label: "Area guides",
    fields: {
      title: { label: "Title", kind: "text" },
      intro: { label: "Introduction", kind: "long" },
      bodyHtml: { label: "Body", kind: "html" },
    },
  },
  faq: {
    label: "FAQs",
    fields: {
      question: { label: "Question", kind: "text" },
      answerHtml: { label: "Answer", kind: "html" },
    },
  },
  menu: {
    label: "Menus",
    fields: { labels: { label: "Link labels", kind: "map" } },
  },
  page: {
    label: "Pages",
    fields: {
      title: { label: "Title", kind: "text" },
      texts: { label: "Texts on the page", kind: "map" },
    },
  },
  project: {
    label: "Projects",
    fields: { descriptionHtml: { label: "Description", kind: "html" } },
  },
  /**
   * One item per agency: the short names the site shows from its data (areas, property types
   * and their plurals, facilities, badges, kinds of nearby places, photo texts), by English.
   */
  names: {
    label: "Names",
    fields: { names: { label: "Areas, types, facilities, badges, places", kind: "map" } },
  },
};

export const translatableTypes = Object.keys(translatable) as TranslatableType[];

export function isTranslatableType(value: unknown): value is TranslatableType {
  return typeof value === "string" && value in translatable;
}

/** A field's value: a string, or texts by their place for "map" fields. */
export type TranslationValue = string | Record<string, string>;
export type TranslationValues = Record<string, TranslationValue>;

/* Page sections: the texts a visitor reads, by "<section id>.<path>" ------------------------ */

/** Addresses, ids and lowercase tokens such as "left", "ink" or "two-column". */
const NOT_TEXT = /^(https?:|mailto:|tel:|\/|#)|^[0-9a-f-]{32,36}$|^[a-z0-9_-]+$/;
const SKIP_KEYS = new Set(["id", "href", "url", "link", "src", "mediaId", "imageId", "icon"]);

type StoredSectionLike = { id: string; props?: unknown };

/** The texts in page sections, keyed by "<section id>.<prop path>". */
export function sectionTexts(sections: StoredSectionLike[]): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (value: unknown, path: string) => {
    if (typeof value === "string") {
      const text = value.trim();
      if (text && !NOT_TEXT.test(text)) out[path] = value;
    } else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}.${i}`));
    else if (value && typeof value === "object")
      for (const [k, v] of Object.entries(value))
        if (!SKIP_KEYS.has(k) && !k.endsWith("Id") && !k.endsWith("Ids")) walk(v, `${path}.${k}`);
  };
  for (const s of sections) walk(s.props, s.id);
  return out;
}

/** Page sections with translated texts put in place (unknown keys are ignored). */
export function withSectionTexts<T extends StoredSectionLike>(
  sections: T[],
  texts: Record<string, string>,
): T[] {
  if (!Object.keys(texts).length) return sections;
  const put = (value: unknown, path: string): unknown => {
    if (typeof value === "string") return texts[path]?.trim() ? texts[path] : value;
    if (Array.isArray(value)) return value.map((v, i) => put(v, `${path}.${i}`));
    if (value && typeof value === "object")
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, put(v, `${path}.${k}`)]));
    return value;
  };
  return sections.map((s) => ({ ...s, props: put(s.props, s.id) }));
}

/* Menus: labels by item id --------------------------------------------------------------- */

type MenuItemLike = { id: string; label: string; children?: MenuItemLike[] };

export function menuLabels(items: MenuItemLike[]): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (list: MenuItemLike[]) => {
    for (const i of list) {
      if (i.label.trim()) out[i.id] = i.label;
      if (i.children) walk(i.children);
    }
  };
  walk(items);
  return out;
}

export function withMenuLabels<T extends MenuItemLike>(
  items: T[],
  labels: Record<string, string>,
): T[] {
  return items.map((i) => ({
    ...i,
    label: labels[i.id]?.trim() ? labels[i.id]! : i.label,
    ...(i.children ? { children: withMenuLabels(i.children, labels) } : {}),
  }));
}

/* Names (the "names" glossary) --------------------------------------------------------------- */

/** Fields that hold addresses, keys or codes, never a name to show. */
const NOT_NAMES = new Set([
  "id",
  "slug",
  "href",
  "url",
  "src",
  "path",
  "reference",
  "email",
  "key",
]);

/** `value` with every string that is exactly a glossary name replaced by its translation. */
export function swapNames<T>(value: T, glossary: Record<string, string>): T {
  if (typeof value === "string") return (glossary[value] ?? value) as T;
  if (Array.isArray(value)) return value.map((v) => swapNames(v, glossary)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value))
      out[k] = NOT_NAMES.has(k) ? v : swapNames(v, glossary);
    return out as T;
  }
  return value;
}
