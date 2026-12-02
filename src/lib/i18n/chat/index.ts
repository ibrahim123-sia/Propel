import { ar } from "./ar";
import { de } from "./de";
import { en, type ChatText } from "./en";
import { fr } from "./fr";
import { hi } from "./hi";
import { ru } from "./ru";
import { ur } from "./ur";
import { zh } from "./zh";

/**
 * The website chat in the visitor's language (Dubai market first). The widget picks one from
 * the browser and offers a switcher; the server writes its notices in it. The assistant itself
 * answers in the language of each message (customer-system.md), whatever the widget shows.
 */

export type { ChatText };
export const chatLocales = ["en", "ar", "ru", "hi", "ur", "zh", "fr", "de"] as const;
export type ChatLocale = (typeof chatLocales)[number];

const texts: Record<ChatLocale, ChatText> = { en, ar, ru, hi, ur, zh, fr, de };

/** Each language in its own name, for the switcher. */
export const chatLocaleNames: Record<ChatLocale, string> = {
  en: "English",
  ar: "العربية",
  ru: "Русский",
  hi: "हिन्दी",
  ur: "اردو",
  zh: "中文",
  fr: "Français",
  de: "Deutsch",
};

const rtl = new Set<ChatLocale>(["ar", "ur"]);

export function isChatLocale(value: unknown): value is ChatLocale {
  return typeof value === "string" && (chatLocales as readonly string[]).includes(value);
}

export function chatDir(locale: ChatLocale): "rtl" | "ltr" {
  return rtl.has(locale) ? "rtl" : "ltr";
}

export function chatText(locale: ChatLocale | null | undefined): ChatText {
  return texts[isChatLocale(locale) ? locale : "en"];
}

/** The first supported language in the browser's list ("ar-AE" -> "ar"), else English. */
export function pickChatLocale(languages: readonly string[]): ChatLocale {
  for (const tag of languages) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isChatLocale(base)) return base;
  }
  return "en";
}
