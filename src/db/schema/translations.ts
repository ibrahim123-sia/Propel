import { index, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { agencyColumn, authorship, idColumn, timestamps } from "./_common";

/**
 * Translations of the agency's content (Phase 3.4): one row per item, language and field.
 * English stays in the content's own tables; a missing row shows the English text. The value
 * is a string, or for menus and page sections a map of the texts by their place.
 */
export const contentTranslations = pgTable(
  "content_translations",
  {
    id: idColumn(),
    agencyId: agencyColumn(),
    /** "property", "post", "area_guide", "faq", "menu" or "page" (features/translations). */
    entityType: text().notNull(),
    entityId: uuid().notNull(),
    locale: text().notNull(),
    field: text().notNull(),
    value: jsonb().$type<string | Record<string, string>>().notNull(),
    /** "ai" while an AI draft has not been edited by a person; "manual" otherwise. */
    source: text().notNull().default("manual"),
    ...timestamps(),
    ...authorship(),
  },
  (t) => [
    uniqueIndex("content_translations_unique").on(t.entityType, t.entityId, t.locale, t.field),
    index("content_translations_lookup_idx").on(t.agencyId, t.entityType, t.locale),
  ],
);
