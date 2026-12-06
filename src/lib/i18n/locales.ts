/**
 * The public site's languages (Phase 3.4). English is the default and has no prefix
 * ("/buy"); every other language lives under its code ("/ar/buy"). Which ones a site offers is
 * Settings -> General -> Website languages. Edge-safe: the middleware uses it too.
 */
export const siteLocales = ["en", "ar", "ur", "ru", "zh", "fr", "de", "hi"] as const;
export type SiteLocale = (typeof siteLocales)[number];
export const defaultLocale: SiteLocale = "en";

/** Each language in its own name, for the switcher. */
export const localeNames: Record<SiteLocale, string> = {
  en: "English",
  ar: "العربية",
  ur: "اردو",
  ru: "Русский",
  zh: "中文",
  fr: "Français",
  de: "Deutsch",
  hi: "हिन्दी",
};

/** Each language's name in English, for the admin. */
export const localeEnglishNames: Record<SiteLocale, string> = {
  en: "English",
  ar: "Arabic",
  ur: "Urdu",
  ru: "Russian",
  zh: "Chinese",
  fr: "French",
  de: "German",
  hi: "Hindi",
};

const rtl = new Set<SiteLocale>(["ar", "ur"]);

export function isSiteLocale(value: unknown): value is SiteLocale {
  return typeof value === "string" && (siteLocales as readonly string[]).includes(value);
}

export function localeDir(locale: SiteLocale): "rtl" | "ltr" {
  return rtl.has(locale) ? "rtl" : "ltr";
}

/** A site path in a language: "/buy" -> "/ar/buy"; English keeps it as it is. */
export function localePath(locale: SiteLocale, path: string): string {
  if (locale === defaultLocale || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === "/") return `/${locale}`;
  return /^\/(\?|#)/.test(path) ? `/${locale}${path.slice(1)}` : `/${locale}${path}`;
}

/** The language a path is in and the path without its prefix: "/ar/buy" -> ar, "/buy". */
export function splitLocale(pathname: string): { locale: SiteLocale; path: string } {
  const first = pathname.split("/")[1];
  if (first && first !== defaultLocale && isSiteLocale(first)) {
    const rest = pathname.slice(first.length + 1);
    return { locale: first, path: rest || "/" };
  }
  return { locale: defaultLocale, path: pathname };
}
