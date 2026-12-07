"use client";

import { useSyncExternalStore } from "react";
import { format } from "@/lib/i18n";
import type { SiteLocale } from "@/lib/i18n/locales";
import { textsFor } from "@/lib/i18n/texts";

type Words = ReturnType<typeof textsFor>["search"]["card"];

/** "Verified today", "Verified 3 days ago" (02 §1 "trust is visible"). */
export function verifiedLabel(iso: string, now: number, w: Words = textsFor("en").search.card) {
  const days = Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
  if (days === 0) return w.verifiedToday;
  if (days === 1) return w.verifiedYesterday;
  if (days < 60) return format(w.verifiedDays, { count: days });
  return format(w.verifiedMonths, { count: Math.round(days / 30) });
}

const onDate = (iso: string, w: Words, locale: SiteLocale) =>
  format(w.verifiedOn, {
    date: new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(iso)),
  });

// The time the page started in the browser: read once, outside rendering.
let pageNow: number | null = null;
const subscribe = () => () => {};
const clientNow = () => (pageNow ??= Date.now());
const serverNow = () => null;

/**
 * The verified date, relative once the page is running in the browser. The server renders
 * the date itself: cards are cached and prerendered, where the clock must not be read
 * (Cache Components), and the same text hydrates without a mismatch.
 */
export function VerifiedAgo({
  iso,
  words = textsFor("en").search.card,
  locale = "en",
}: {
  iso: string;
  words?: Words;
  locale?: SiteLocale;
}) {
  const now = useSyncExternalStore(subscribe, clientNow, serverNow);
  return <>{now === null ? onDate(iso, words, locale) : verifiedLabel(iso, now, words)}</>;
}
