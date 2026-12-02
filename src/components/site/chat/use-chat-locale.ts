"use client";

import { useCallback, useSyncExternalStore } from "react";
import { isChatLocale, pickChatLocale, type ChatLocale } from "@/lib/i18n/chat";

/**
 * The chat widget's language: the one the visitor picked in the switcher (kept in this
 * browser), else the browser's own language, else English. The server always renders English,
 * so the first paint matches and the language follows right after.
 */

const KEY = "propel-chat-lang";
const CHANGED = "propel:chat-lang";
/** The pick for this page, also when storage is blocked. */
let picked: ChatLocale | null = null;

function read(): ChatLocale {
  if (picked) return picked;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isChatLocale(saved)) return saved;
  } catch {
    // storage blocked: the browser's language decides
  }
  return pickChatLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener("languagechange", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener("languagechange", onChange);
  };
}

export function useChatLocale(): [ChatLocale, (locale: ChatLocale) => void] {
  const locale = useSyncExternalStore(subscribe, read, () => "en" as const);
  const setLocale = useCallback((next: ChatLocale) => {
    picked = next;
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      // not kept, but used for this page
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [locale, setLocale];
}
