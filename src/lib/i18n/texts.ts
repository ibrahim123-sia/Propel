import { account } from "./dictionaries/account";
import { admin } from "./dictionaries/admin";
import { ai } from "./dictionaries/ai";
import { brochure } from "./dictionaries/brochure";
import { calculators } from "./dictionaries/calculators";
import { cms } from "./dictionaries/cms";
import { compare } from "./dictionaries/compare";
import { content } from "./dictionaries/content";
import { demo } from "./dictionaries/demo";
import { sectionsText } from "./dictionaries/home";
import { inbox } from "./dictionaries/inbox";
import { leads } from "./dictionaries/leads";
import { newsletter } from "./dictionaries/newsletter";
import { pages } from "./dictionaries/pages";
import { priceTrends } from "./dictionaries/price-trends";
import { property } from "./dictionaries/property";
import { reports } from "./dictionaries/reports";
import { search } from "./dictionaries/search";
import { site } from "./dictionaries/site";
import { valuation } from "./dictionaries/valuation";
import { viewings } from "./dictionaries/viewings";
import type { SiteLocale } from "./locales";
import { ar } from "./translations/ar";

/**
 * Every UI dictionary in one object, by its export name. English is the source; a language's
 * file in ./translations gives the strings it has translated and the rest stay English, so a
 * new string never breaks another language. Server components read them with texts()
 * (./server.ts), client components with useTexts() (components/i18n).
 */
export const englishTexts = {
  site,
  account,
  admin,
  ai,
  brochure,
  calculators,
  cms,
  compare,
  content,
  demo,
  sectionsText,
  inbox,
  leads,
  newsletter,
  pages,
  priceTrends,
  property,
  reports,
  search,
  valuation,
  viewings,
};
export type Texts = typeof englishTexts;

type Widen<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? readonly Widen<U>[]
    : { [K in keyof T]?: Widen<T[K]> };
/** A language's translations: any part of the English texts, strings in that language. */
export type Translation = { [K in keyof Texts]?: Widen<Texts[K]> };

const translations: Partial<Record<SiteLocale, Translation>> = { ar };

function merge<T>(base: T, over: unknown): T {
  if (over === undefined || over === null) return base;
  if (typeof base === "string") return (typeof over === "string" && over ? over : base) as T;
  if (Array.isArray(base))
    return (Array.isArray(over) && over.length === base.length ? over : base) as T;
  if (typeof base !== "object" || typeof over !== "object") return base;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(base as Record<string, unknown>))
    out[k] = merge(v, (over as Record<string, unknown>)[k]);
  return out as T;
}

const merged = new Map<SiteLocale, Texts>();

/** The UI texts in a language, English wherever it has no translation yet. */
export function textsFor(locale: SiteLocale): Texts {
  if (locale === "en") return englishTexts;
  let t = merged.get(locale);
  if (!t) {
    t = merge(englishTexts, translations[locale]);
    merged.set(locale, t);
  }
  return t;
}
