"use client";

import { createContext, useContext, type ReactNode } from "react";
import { defaultLocale, type SiteLocale } from "@/lib/i18n/locales";

const LocaleContext = createContext<SiteLocale>(defaultLocale);

/** The page's language for client components (set by the site's root layout). */
export function LocaleProvider({ locale, children }: { locale: SiteLocale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

/** The language of the page this component is on ("en" in the admin). */
export function useLocale(): SiteLocale {
  return useContext(LocaleContext);
}
