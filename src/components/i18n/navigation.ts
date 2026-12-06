"use client";

import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { useMemo } from "react";
import { localePath, splitLocale } from "@/lib/i18n/locales";
import { useLocale } from "./locale-provider";

/** useRouter whose push, replace and prefetch keep the page's language (see ./link.tsx). */
export function useRouter() {
  const router = useNextRouter();
  const locale = useLocale();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) =>
        router.push(localePath(locale, href), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) =>
        router.replace(localePath(locale, href), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) =>
        router.prefetch(localePath(locale, href), options),
    }),
    [router, locale],
  );
}

/** The page's path without its language prefix ("/ar/account" -> "/account"). */
export function usePathname(): string {
  return splitLocale(useNextPathname()).path;
}
