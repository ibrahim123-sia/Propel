"use client";

import type { ComponentProps } from "react";
import { localePath } from "@/lib/i18n/locales";
import { useLocale } from "./locale-provider";

/**
 * A plain <a> that keeps the visitor in the page's language ("/insights/x" on an Arabic page
 * goes to "/ar/insights/x"). Other sites, files and /api addresses stay as they are.
 */
export function Anchor({ href, ...props }: ComponentProps<"a">) {
  const locale = useLocale();
  return <a href={href ? localePath(locale, href) : href} {...props} />;
}
