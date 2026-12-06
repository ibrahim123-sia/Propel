import type { SiteLocale } from "@/lib/i18n/locales";
import { templateDefaults, type TemplateKey } from "./defaults";
import { ar } from "./email-i18n/ar";
import { de } from "./email-i18n/de";
import { hi } from "./email-i18n/hi";
import { ru } from "./email-i18n/ru";

/**
 * Customer emails in the customer's language (Phase 3.4): the built-in wording of every
 * customer template, the sign-up and password emails, the alert emails' own words and the
 * footer. A template the agency rewrote (Settings -> Templates) keeps the agency's words.
 * Internal emails (to the team) stay English. Client-safe.
 */

/** Templates customers receive (a test checks this matches their audience in ./defaults). */
export const customerTemplateKeys = [
  "lead.auto_reply",
  "followup.check_in",
  "followup.homes",
  "followup.last",
  "viewing.confirmed",
  "viewing.rescheduled",
  "viewing.cancelled",
  "viewing.reminder",
  "viewing.feedback",
  "shortlist.sent",
  "brochure.link",
  "compare.sent",
  "alerts.new_match",
  "alerts.digest",
  "alerts.similar_home",
  "alerts.price_drop",
  "alerts.status_change",
  "tools.roi_report",
  "newsletter.confirm",
  "account.deleted",
  "account.export_ready",
] as const satisfies readonly TemplateKey[];
export type CustomerTemplateKey = (typeof customerTemplateKeys)[number];

export type EmailTemplateText = { subject: string; body: string; button?: string };

export type EmailStrings = {
  licence: string;
  verify: {
    subject: string;
    heading: string;
    hello: string;
    text: string;
    button: string;
    small: string;
  };
  reset: { subject: string; heading: string; hello: string; button: string; small: string };
  alerts: {
    homesOne: string;
    homesMany: string;
    today: string;
    thisWeek: string;
    stopSearch: string;
    stopPriceDrop: string;
    stopStatus: string;
    stopNewHomes: string;
    manage: string;
    moreOne: string;
    moreMany: string;
    bed: string;
    studio: string;
  };
  templates: Partial<Record<TemplateKey, EmailTemplateText>>;
};

const englishTemplates = Object.fromEntries(
  customerTemplateKeys.map((k) => {
    const e = (templateDefaults[k] as { email?: EmailTemplateText }).email!;
    return [k, e];
  }),
) as Partial<Record<TemplateKey, EmailTemplateText>>;

export const englishEmail: EmailStrings = {
  licence: "Licence {number}",
  verify: {
    subject: "Confirm your email for {agency}",
    heading: "Confirm your email",
    hello: "Hi {name}, thanks for creating an account with {agency}.",
    text: "Confirm your email address to save homes, searches and get alerts.",
    button: "Confirm my email",
    small:
      "The link works for 24 hours. If you did not create this account, you can ignore this email.",
  },
  reset: {
    subject: "Reset your password",
    heading: "Reset your password",
    hello: "Hi {name}, we received a request to reset your password.",
    button: "Choose a new password",
    small:
      "The link works for 1 hour. If you did not ask for this, ignore this email: your password stays the same.",
  },
  alerts: {
    homesOne: "1 new home",
    homesMany: "{count} new homes",
    today: "today",
    thisWeek: "this week",
    stopSearch: "Stop alerts for this search",
    stopPriceDrop: "Stop price drop emails",
    stopStatus: "Stop status emails",
    stopNewHomes: "Stop new home emails",
    manage: "Manage your alerts",
    moreOne: "And 1 more home.",
    moreMany: "And {count} more homes.",
    bed: "{count} bed",
    studio: "Studio",
  },
  templates: englishTemplates,
};

/** What a translation must give: every string (templates may leave some out). */
export type EmailTranslation = Omit<EmailStrings, "templates"> & {
  templates: Record<CustomerTemplateKey, EmailTemplateText>;
};

const translations: Partial<Record<SiteLocale, EmailTranslation>> = { ar, de, ru, hi };

/** The email texts in a language; English for one without email translations. */
export function emailTexts(locale: SiteLocale | string | null | undefined): EmailStrings {
  const t = locale ? translations[locale as SiteLocale] : undefined;
  if (!t) return englishEmail;
  return { ...t, templates: { ...englishTemplates, ...t.templates } };
}

/** Languages whose customer emails are translated. */
export const emailLocales = ["en", ...Object.keys(translations)] as SiteLocale[];

/** A right-to-left language (the email's direction). */
export const emailDir = (locale: string | null | undefined) =>
  locale === "ar" || locale === "ur" ? "rtl" : "ltr";
