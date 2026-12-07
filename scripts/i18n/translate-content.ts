import "../lib/env";
import { writeFileSync } from "node:fs";
import { closeDb, getDb } from "../../src/db/client";
import { translateTexts } from "../../src/features/ai/helpers";
import { bundleTypes, exportTranslations } from "../../src/features/translations/bundle";
import {
  englishOf,
  savedTranslations,
  translationItems,
  writeTranslation,
} from "../../src/features/translations/admin";
import type { TranslationValues } from "../../src/features/translations/registry";
import { isSiteLocale, localeEnglishNames } from "../../src/lib/i18n/locales";

/**
 * `pnpm translate:content <code> [--all] [--export <file>]`: drafts translations of every
 * listing, post, area guide, FAQ, menu and page with the AI (Settings -> Integrations), like
 * "Translate with AI" in Website -> Translations, and saves them marked as AI drafts. Items
 * already translated are skipped unless --all. --export writes them to a file by what each
 * item is (the demo seed puts them back after its nightly reset).
 */
const args = process.argv.slice(2);
const locale = args[0] ?? "";
const all = args.includes("--all");
const exportAt = args.includes("--export") ? args[args.indexOf("--export") + 1] : null;

if (!isSiteLocale(locale) || locale === "en") {
  console.error("Usage: pnpm translate:content <ar|ur|ru|zh|fr|de|hi> [--all] [--export file]");
  process.exit(1);
}
const language = localeEnglishNames[locale];

function flatten(english: TranslationValues): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [field, v] of Object.entries(english))
    if (typeof v === "string") out[field] = v;
    else for (const [k, text] of Object.entries(v)) out[`${field}.${k}`] = text;
  return out;
}

function unflatten(english: TranslationValues, flat: Record<string, string>): TranslationValues {
  const out: TranslationValues = {};
  for (const [key, text] of Object.entries(flat)) {
    const dot = key.indexOf(".");
    const field =
      dot > 0 && typeof english[key.slice(0, dot)] === "object" ? key.slice(0, dot) : key;
    if (field === key) out[field] = text;
    else ((out[field] ??= {}) as Record<string, string>)[key.slice(dot + 1)] = text;
  }
  return out;
}

/** Long texts go to the model in parts so each answer stays within its length. */
function chunks(
  source: Record<string, string>,
  max = 6000,
  maxTexts = 40,
): Array<Record<string, string>> {
  const out: Array<Record<string, string>> = [];
  let cur: Record<string, string> = {};
  let size = 0;
  for (const [k, v] of Object.entries(source)) {
    if ((size + v.length > max || Object.keys(cur).length >= maxTexts) && size > 0) {
      out.push(cur);
      cur = {};
      size = 0;
    }
    cur[k] = v;
    size += v.length;
  }
  if (size > 0) out.push(cur);
  return out;
}

try {
  const db = await getDb();
  let done = 0;
  let failed = 0;
  for (const type of bundleTypes) {
    const items = await translationItems(db, type, "", 10_000);
    for (const item of items) {
      const saved = (await savedTranslations(db, type, item.id))[locale]?.values ?? {};
      // Names grow with the data: only the ones not translated yet (all of them with --all).
      const names = type === "names";
      if (!all && !names && Object.keys(saved).length) continue;
      const english = await englishOf(db, type, item.id);
      if (!english) continue;
      const known = names && !all ? ((saved.names ?? {}) as Record<string, string>) : {};
      const source = Object.fromEntries(
        Object.entries(flatten(english)).filter(([k]) => !(k.slice(6) in known)),
      );
      if (names && Object.keys(source).length === 0) continue;
      const result: Record<string, string> = {};
      let ok = true;
      for (const part of chunks(source)) {
        let res = await translateTexts(db, part, language);
        // A bad answer for several texts: try them one by one (and once more each).
        if (!res.ok && Object.keys(part).length > 1) {
          const one: Record<string, string> = {};
          let each = true;
          for (const [k, v] of Object.entries(part)) {
            let r = await translateTexts(db, { [k]: v }, language);
            if (!r.ok) r = await translateTexts(db, { [k]: v }, language);
            if (!r.ok) {
              each = false;
              break;
            }
            Object.assign(one, r.value);
          }
          if (each) res = { ok: true, value: one };
        } else if (!res.ok) res = await translateTexts(db, part, language);
        if (!res.ok) {
          ok = false;
          console.warn(`  ! ${type} ${item.label}: ${res.message}`);
          break;
        }
        Object.assign(result, res.value);
      }
      if (!ok) {
        failed++;
        continue;
      }
      const values = unflatten(english, result);
      if (names) values.names = { ...known, ...(values.names as Record<string, string>) };
      await writeTranslation(db, {
        type,
        id: item.id,
        locale,
        values,
        aiFields: Object.keys(values),
        actorId: null,
      });
      done++;
      console.log(`  ✓ ${type} ${item.label}`);
    }
  }
  console.log(`[translate] ${done} translated, ${failed} failed (${language}).`);
  if (exportAt) {
    const bundle = await exportTranslations(db, locale);
    writeFileSync(exportAt, `${JSON.stringify(bundle, null, 1)}\n`);
    console.log(`[translate] ${bundle.items.length} items written to ${exportAt}`);
  }
} catch (err) {
  console.error("[translate] failed:", err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
