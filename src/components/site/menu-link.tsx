"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { useTexts } from "@/components/i18n/texts";
import type { SiteLink } from "@/features/menus/schema";
import { localePath } from "@/lib/i18n/locales";

export const menuLinkClass =
  "text-[15px] font-medium text-ink transition-colors duration-150 hover:text-accent";

/**
 * A menu link (header, phone menu, footer); one that opens a new tab says so. Site addresses
 * keep the page's language.
 */
export function MenuLink({
  link,
  className = menuLinkClass,
  onClick,
}: {
  link: Pick<SiteLink, "label" | "href" | "newTab">;
  className?: string;
  onClick?: () => void;
}) {
  const { site } = useTexts();
  const locale = useLocale();
  return (
    <a
      href={localePath(locale, link.href)}
      target={link.newTab ? "_blank" : undefined}
      rel={link.newTab ? "noopener noreferrer" : undefined}
      className={className}
      onClick={onClick}
    >
      {link.label}
      {link.newTab && <span className="sr-only"> {site.a11y.newTab}</span>}
    </a>
  );
}
