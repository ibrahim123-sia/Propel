import { Anchor } from "@/components/i18n/anchor";
import { MessageCircleIcon, PhoneIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { legalPageLinks } from "@/features/cms/page-public";
import { getPublicMedia } from "@/features/media/queries";
import { getSettings } from "@/features/settings/queries";
import { siteSettings } from "@/features/translations/queries";
import { currentYear } from "@/features/site/time";
import { format } from "@/lib/i18n";

import { CookieBanner, CookieSettingsLink } from "./cookie-banner";
import { Logo } from "./logo";
import { texts } from "@/lib/i18n/server";

/**
 * The landing template (08 §1): for ad campaigns. Logo and phone at the top, no menus, and
 * only the legal line at the bottom, so visitors stay with the offer.
 */
export async function LandingChrome({ children }: { children: ReactNode }) {
  const { site, cms } = await texts();
  const [general, contact, legal, year, links] = await Promise.all([
    siteSettings("general"),
    siteSettings("contact"),
    getSettings("legal"),
    currentYear(),
    legalPageLinks(),
  ]);
  const logo = await getPublicMedia(general.logoLightId);
  const whatsapp = contact.whatsapp.replace(/\D/g, "");
  const legalLinks = [links.privacy, links.terms].filter((l) => l !== null);
  return (
    <>
      <Anchor
        href="#main"
        className="sr-only z-50 rounded-md bg-ink px-4 py-2 text-surface focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {site.a11y.skipToContent}
      </Anchor>
      <header className="border-b border-border bg-surface">
        <div className="container-site flex h-[68px] items-center justify-between gap-4">
          <Logo agencyName={general.agencyName} logo={logo} />
          <div className="flex items-center gap-2">
            {whatsapp && (
              <Anchor
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-[12px] border border-border px-3 text-[14px] font-semibold text-ink hover:border-ink/40"
              >
                <MessageCircleIcon className="size-4" aria-hidden />
                <span className="hidden sm:inline">{cms.landing.whatsapp}</span>
                <span className="sr-only sm:hidden">{cms.landing.whatsapp}</span>
              </Anchor>
            )}
            {contact.phone && (
              <Anchor
                href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}
                className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-accent px-4 text-[14px] font-semibold text-on-accent hover:bg-accent/90"
              >
                <PhoneIcon className="size-4" aria-hidden />
                <span className="sr-only">{cms.landing.call}</span>
                <span className="tabular">{contact.phone}</span>
              </Anchor>
            )}
          </div>
        </div>
      </header>
      <main id="main" className="min-h-[60vh]">
        {children}
      </main>
      <footer className="bg-ink text-sm text-surface/80">
        <div className="container-site flex flex-col gap-3 py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>
              {format(site.footer.rights, {
                year,
                agency: general.legalName || general.agencyName,
              })}
            </span>
            {general.licenceNumber && (
              <span>{format(site.footer.licence, { number: general.licenceNumber })}</span>
            )}
            {legalLinks.map((l) => (
              <Anchor key={l.href} href={l.href} className="hover:text-surface">
                {l.label}
              </Anchor>
            ))}
            <CookieSettingsLink className="underline-offset-4 hover:text-surface hover:underline" />
          </div>
          {general.poweredBy.show && general.poweredBy.text && (
            <PoweredBy text={general.poweredBy.text} url={general.poweredBy.url} />
          )}
        </div>
      </footer>
      <Toaster position="bottom-center" />
      <CookieBanner
        text={legal.cookieBanner.text}
        analyticsLabel={legal.cookieBanner.analyticsLabel}
        marketingLabel={legal.cookieBanner.marketingLabel}
        policyHref={links.cookies?.href ?? null}
      />
    </>
  );
}

/** The white-label "Powered by" line (Settings -> General). */
function PoweredBy({ text, url }: { text: string; url: string }) {
  return url ? (
    <Anchor href={url} className="text-surface/70 hover:text-surface" rel="noopener">
      {text}
    </Anchor>
  ) : (
    <span className="text-surface/70">{text}</span>
  );
}
