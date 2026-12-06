"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localePath } from "@/lib/i18n/locales";
import { useLocale } from "./locale-provider";

/**
 * next/link that keeps the visitor in the page's language: "/buy" on an Arabic page goes to
 * "/ar/buy". Use it for every site link; English pages and other sites are left as they are.
 */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  const to =
    typeof href === "string"
      ? localePath(locale, href)
      : { ...href, pathname: href.pathname ? localePath(locale, href.pathname) : href.pathname };
  return <NextLink href={to} {...props} />;
}
