import type { CSSProperties } from "react";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getSettings } from "@/features/settings/queries";
import { getPublicMedia } from "@/features/media/queries";
import { siteTitleTemplate } from "@/features/seo/titles";
import { bodyFontFaces, chatScriptFonts, fontVariableClasses } from "@/lib/fonts";
import { brandingCss } from "@/lib/tokens";
import { readEnv } from "@/lib/legacy-env";

/**
 * The <html> both root layouts share: the public site's ([lang]/layout.tsx, in the visitor's
 * language and direction) and the admin's (admin/layout.tsx, English). Each imports
 * globals.css itself.
 */

// The settings and media reads are cached functions, so this stays part of the static shell.
export async function rootMetadata(): Promise<Metadata> {
  const [general, seo] = await Promise.all([getSettings("general"), getSettings("seo")]);
  const favicon = await getPublicMedia(general.faviconId);
  const appIcon = await getPublicMedia(general.appIconId);
  const agency = general.agencyName;
  return {
    metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
    title: {
      default: agency,
      // Settings pattern like "%page% | %agency%"; Next fills %s with the page title.
      template: siteTitleTemplate(seo.titlePattern, agency),
    },
    description: seo.defaultMetaDescription || general.shortDescription || undefined,
    applicationName: agency,
    icons: favicon
      ? { icon: favicon.url, apple: appIcon?.url ?? favicon.url }
      : { icon: "/favicon.ico" },
    verification: {
      google: seo.googleVerification || undefined,
      other: seo.bingVerification ? { "msvalidate.01": seo.bingVerification } : undefined,
    },
    robots:
      seo.allowIndexing && readEnv("PROPEL_ENV") !== "staging"
        ? undefined
        : { index: false, follow: false },
  };
}

export const rootViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F3EE",
};

export async function RootDocument({
  lang,
  dir,
  children,
}: {
  lang: string;
  dir: "ltr" | "rtl";
  children: ReactNode;
}) {
  const branding = await getSettings("branding");
  return (
    <html
      lang={lang}
      dir={dir}
      className={fontVariableClasses}
      style={
        {
          "--font-chat-scripts": chatScriptFonts,
          "--font-body-face": bodyFontFaces[branding.fontBody] ?? bodyFontFaces.Manrope,
        } as CSSProperties
      }
      suppressHydrationWarning
    >
      <head>
        {/* Design tokens from Settings -> Branding (validated values only, see lib/tokens.ts). */}
        <style id="propel-tokens" dangerouslySetInnerHTML={{ __html: brandingCss(branding) }} />
      </head>
      <body>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
