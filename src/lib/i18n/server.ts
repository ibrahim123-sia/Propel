import { lang } from "next/root-params";
import { defaultLocale, isSiteLocale, type SiteLocale } from "./locales";
import { textsFor, type Texts } from "./texts";

/**
 * The language of the site page being rendered (the [lang] root segment), for server
 * components and the helpers they call. Cached functions that use it are keyed by it.
 * Not available in server actions or route handlers: those get the language from the page.
 */
export async function currentLocale(): Promise<SiteLocale> {
  try {
    const value = await lang();
    return isSiteLocale(value) ? value : defaultLocale;
  } catch {
    // Outside the site (an admin preview of a site component): English.
    return defaultLocale;
  }
}

/** The UI texts in the page's language (see ./texts.ts). */
export async function texts(): Promise<Texts> {
  return textsFor(await currentLocale());
}
