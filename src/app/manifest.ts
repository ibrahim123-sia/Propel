import type { MetadataRoute } from "next";
import { getPublicMedia } from "@/features/media/queries";
import { getSettings } from "@/features/settings/queries";

/**
 * Install the admin on a phone (agents reply from it all day): name and icon from
 * Settings -> General, colours from Branding. Opens on the admin.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [general, branding] = await Promise.all([getSettings("general"), getSettings("branding")]);
  const icon = await getPublicMedia(general.appIconId ?? general.faviconId);
  const square = icon && icon.width && icon.height && icon.width === icon.height;
  return {
    name: `${general.agencyName} · ${general.productName}`,
    short_name: general.agencyName.slice(0, 24),
    description: general.shortDescription || undefined,
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: branding.colors.bg,
    theme_color: branding.colors.ink,
    icons: square
      ? [256, 640].map((w) => ({
          src: `${icon.url}?w=${w}&q=90`,
          sizes: `${w}x${w}`,
          purpose: "any",
        }))
      : [],
  };
}
