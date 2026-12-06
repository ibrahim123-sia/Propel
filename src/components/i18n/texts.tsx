"use client";

import { englishTexts, textsFor, type Texts } from "@/lib/i18n/texts";
import { useLocale } from "./locale-provider";

/** The UI texts in the page's language, for client components (see lib/i18n/texts.ts). */
export function useTexts(): Texts {
  const locale = useLocale();
  return locale === "en" ? englishTexts : textsFor(locale);
}
