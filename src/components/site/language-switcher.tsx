"use client";

import { ChevronDownIcon, GlobeIcon } from "lucide-react";
import { cn } from "cn";
import { useLocale } from "@/components/i18n/locale-provider";
import { usePathname } from "@/components/i18n/navigation";
import { localeNames, localePath, type SiteLocale } from "@/lib/i18n/locales";

/**
 * The website's languages (Settings -> General -> Website languages): the same page in each.
 * Plain links, so the new language loads as a whole page (its own direction and fonts).
 */
export function LanguageSwitcher({
  languages,
  label,
  variant = "menu",
}: {
  languages: SiteLocale[];
  label: string;
  variant?: "menu" | "list";
}) {
  const locale = useLocale();
  const path = usePathname();
  const all: SiteLocale[] = ["en", ...languages.filter((l) => l !== "en")];
  if (all.length < 2) return null;
  const href = (l: SiteLocale) => localePath(l, path);

  if (variant === "list")
    return (
      <nav aria-label={label} className="flex flex-col gap-2">
        <span className="mb-2 text-eyebrow text-text-muted">{label}</span>
        <div className="flex flex-wrap gap-2">
          {all.map((l) => (
            <a
              key={l}
              href={href(l)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[14px] font-medium",
                l === locale
                  ? "border-ink bg-ink text-surface"
                  : "border-border bg-surface text-ink",
              )}
            >
              {localeNames[l]}
            </a>
          ))}
        </div>
      </nav>
    );

  return (
    <details className="group relative">
      <summary
        aria-label={label}
        className="flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-ink hover:bg-surface-muted [&::-webkit-details-marker]:hidden"
      >
        <GlobeIcon className="size-4" aria-hidden />
        <span lang={locale}>{localeNames[locale]}</span>
        <ChevronDownIcon
          className="size-4 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <ul className="absolute end-0 z-50 mt-2 min-w-40 rounded-card border border-border bg-surface p-1 shadow-lg">
        {all.map((l) => (
          <li key={l}>
            <a
              href={href(l)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              className={cn(
                "block rounded-button px-3 py-2 text-[14px] text-ink hover:bg-surface-muted",
                l === locale && "font-semibold",
              )}
            >
              {localeNames[l]}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
