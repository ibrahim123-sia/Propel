/**
 * The Intl locale for dates in a site language: English keeps the format the code asked for
 * (`english`, e.g. "en-GB" for "21 October 2026"); other languages use their own.
 */
export const dateLocale = (locale: string, english = "en-GB"): string =>
  locale === "en" ? english : locale;
