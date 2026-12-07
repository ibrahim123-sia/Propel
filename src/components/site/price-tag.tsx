import { cn } from "cn";
import { displayPrice, type Rates } from "@/lib/currency-display";
import { format } from "@/lib/i18n";
import type { SiteLocale } from "@/lib/i18n/locales";
import { textsFor } from "@/lib/i18n/texts";

/**
 * PriceTag (02 §4): the visitor's currency with "≈" when converted (tooltip with the listed
 * price), "Price on request", "from" and "/ year" or "/ month" for rentals.
 */
export function PriceTag({
  price,
  currency,
  visitorCurrency,
  rates,
  period,
  from,
  className,
  onRequestText,
  locale = "en",
}: {
  price: number | null;
  currency: string;
  visitorCurrency: string;
  rates: Rates;
  period?: "year" | "month" | null;
  from?: boolean;
  className?: string;
  onRequestText?: string;
  /** The page's language (words around the price). */
  locale?: SiteLocale;
}) {
  const w = textsFor(locale).search.card;
  if (price == null)
    return (
      <span className={cn("font-bold text-ink", className)}>
        {onRequestText ?? w.priceOnRequest}
      </span>
    );
  const d = displayPrice(price, currency, visitorCurrency, rates);
  return (
    <span className={cn("font-bold text-ink tabular", className)}>
      {from && (
        <span className="me-1 text-[0.75em] font-medium text-text-muted">{w.priceFrom}</span>
      )}
      <span title={d.approximate ? format(w.approximate, { listed: d.listed }) : undefined}>
        {d.text}
      </span>
      {period && (
        <span className="ms-1 text-[0.7em] font-medium text-text-muted">
          {period === "year" ? w.perYear : w.perMonth}
        </span>
      )}
    </span>
  );
}
