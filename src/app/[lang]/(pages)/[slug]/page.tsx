import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { PageView } from "@/components/site/page-view";
import { pageMetadata } from "@/features/cms/page-metadata";
import { findPublicPage, pageRedirect } from "@/features/cms/page-public";
import { localePath } from "@/lib/i18n/locales";
import { currentLocale } from "@/lib/i18n/server";

/**
 * Any /[slug] (06 §1): a published page from the page builder, in its template. An old address
 * redirects (slug changes add a 301); anything else is the helpful 404. The page is cached and
 * expires when it is published again.
 */
export const instant = false;

export async function generateMetadata(props: PageProps<"/[lang]/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const page = await findPublicPage(slug);
  return page ? pageMetadata(page, `/${page.slug}`) : {};
}

export default async function BuilderPage(props: PageProps<"/[lang]/[slug]">) {
  const { slug } = await props.params;
  const page = await findPublicPage(slug);
  const locale = await currentLocale();
  if (!page) {
    const moved = await pageRedirect(slug);
    if (moved) (moved.permanent ? permanentRedirect : redirect)(localePath(locale, moved.to));
    notFound();
  }
  // The home page lives at "/".
  if (page.isHome) permanentRedirect(localePath(locale, "/"));
  return <PageView page={page} />;
}
