import { lang } from "next/root-params";
import { defaultLocale, isSiteLocale, type SiteLocale } from "./locales";

/**
 * The language of the site page being rendered (the [lang] root segment), for server
 * components and the helpers they call. Cached functions that use it are keyed by it.
 * Not available in server actions or route handlers: those get the language from the page.
 */
export async function currentLocale(): Promise<SiteLocale> {
  const value = await lang();
  return isSiteLocale(value) ? value : defaultLocale;
}
