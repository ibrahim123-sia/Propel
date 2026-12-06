"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { translateTexts } from "@/features/ai/helpers";
import { loadSettings } from "@/features/settings/queries";
import { ActionError, adminAction } from "@/lib/actions";
import { tags } from "@/lib/cache-tags";
import { localeEnglishNames, siteLocales } from "@/lib/i18n/locales";
import { englishOf, savedTranslations, translationItems, writeTranslation } from "./admin";
import {
  translatable,
  translatableTypes,
  type TranslatableType,
  type TranslationValues,
} from "./registry";

/**
 * Website -> Translations (Phase 3.4). "Translate with AI" only drafts: nothing is saved until
 * the admin presses Save, and a saved AI draft stays marked until a person edits it.
 */

const type = z
  .enum(translatableTypes as [string, ...string[]])
  .transform((t) => t as TranslatableType);
const locale = z.enum(siteLocales.filter((l) => l !== "en") as [string, ...string[]]);
const values = z.record(
  z.string(),
  z.union([z.string().max(100_000), z.record(z.string(), z.string().max(5_000))]),
);

async function offeredLocale(code: string) {
  const { languages } = await loadSettings("general", await getDb());
  if (!(languages as string[]).includes(code))
    throw new ActionError(
      "Turn this language on in Settings -> General -> Website languages first.",
      "VALIDATION",
    );
}

export const searchTranslationItems = adminAction(
  z.object({ type, q: z.string().max(100).default("") }),
  { area: "website" },
  async ({ type, q }) => ({ items: await translationItems(await getDb(), type, q) }),
);

export const loadTranslationItem = adminAction(
  z.object({ type, id: z.uuid() }),
  { area: "website" },
  async ({ type, id }) => {
    const db = await getDb();
    const english = await englishOf(db, type, id);
    if (!english) throw new ActionError("This item no longer exists.", "NOT_FOUND");
    return { english, saved: await savedTranslations(db, type, id) };
  },
);

export const saveTranslation = adminAction(
  z.object({ type, id: z.uuid(), locale, values, aiFields: z.array(z.string()).default([]) }),
  { write: true, area: "website" },
  async (input, ctx) => {
    await offeredLocale(input.locale);
    const db = await getDb();
    if (!(await englishOf(db, input.type, input.id)))
      throw new ActionError("This item no longer exists.", "NOT_FOUND");
    await db.transaction((tx) =>
      writeTranslation(tx, { ...input, actorId: ctx.actor.type === "admin" ? ctx.actor.id : null }),
    );
    updateTag(tags.translations);
    return { saved: true };
  },
);

/** Map fields go to the model as "<field>.<key>" texts and come back the same way. */
function flatten(english: TranslationValues): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, v] of Object.entries(english))
    if (typeof v === "string") out[field] = v;
    else for (const [k, text] of Object.entries(v)) out[`${field}.${k}`] = text;
  return out;
}

export const aiTranslate = adminAction(
  z.object({ type, id: z.uuid(), locale, fields: z.array(z.string()).optional() }),
  { area: "website" },
  async ({ type, id, locale, fields }) => {
    const db = await getDb();
    const english = await englishOf(db, type, id);
    if (!english) throw new ActionError("This item no longer exists.", "NOT_FOUND");
    const wanted = fields?.length ? fields : Object.keys(translatable[type].fields);
    const source = flatten(
      Object.fromEntries(Object.entries(english).filter(([f]) => wanted.includes(f))),
    );
    const res = await translateTexts(db, source, localeEnglishNames[locale as never] ?? locale);
    if (!res.ok) throw new ActionError(res.message, "AI_UNAVAILABLE");
    const draft: TranslationValues = {};
    for (const [key, text] of Object.entries(res.value)) {
      const dot = key.indexOf(".");
      const field =
        dot > 0 && typeof english[key.slice(0, dot)] === "object" ? key.slice(0, dot) : key;
      if (field === key) draft[field] = text;
      else {
        const m = (draft[field] ??= {}) as Record<string, string>;
        m[key.slice(dot + 1)] = text;
      }
    }
    return { draft };
  },
);
