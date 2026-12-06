import { notFound } from "next/navigation";
import { isTranslatedLocale } from "@/lib/i18n/texts";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { RootDocument, rootMetadata, rootViewport } from "@/components/root-document";
import { getSettings } from "@/features/settings/queries";
import { defaultLocale, isSiteLocale, localeDir, siteLocales } from "@/lib/i18n/locales";
import "../globals.css";

export const generateMetadata = rootMetadata;
export const viewport = rootViewport;

/**
 * Every language is known when the site is built: English pages are prerendered, the others
 * are rendered on first visit and cached the same way.
 */
export function generateStaticParams() {
  return siteLocales.map((lang) => ({ lang }));
}

/**
 * The public site's root layout, in the page's language: English at "/" (the middleware
 * rewrites it to /en internally), the others at "/<code>/" when Settings -> General offers them.
 */
export default async function SiteRootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isSiteLocale(lang)) notFound();
  if (lang !== defaultLocale) {
    const { languages } = await getSettings("general");
    if (!(languages as string[]).includes(lang) || !isTranslatedLocale(lang)) notFound();
  }
  return (
    <RootDocument lang={lang} dir={localeDir(lang)}>
      <LocaleProvider locale={lang}>{children}</LocaleProvider>
    </RootDocument>
  );
}
