import {
  Cormorant_Garamond,
  DM_Sans,
  DM_Serif_Display,
  Fraunces,
  Inter,
  Libre_Baskerville,
  Lora,
  Manrope,
  Noto_Naskh_Arabic,
  Noto_Sans_Devanagari,
  Nunito_Sans,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Work_Sans,
} from "next/font/google";
import type { FontName } from "@/lib/font-vars";

/**
 * Self-hosted fonts (next/font, no layout shift). The admin picks one display and one body
 * font in Settings -> Branding; every option is declared here because next/font works at
 * build time. Browsers only download the files of the fonts the page actually uses.
 */

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
});
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-cormorant",
  display: "swap",
  preload: false,
});
const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-dm-serif",
  display: "swap",
  preload: false,
});
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", display: "swap", preload: false });
const baskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-baskerville",
  display: "swap",
  preload: false,
});

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
  preload: false,
});
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  preload: false,
});
const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
  display: "swap",
  preload: false,
});
const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito-sans",
  display: "swap",
  preload: false,
});

/**
 * The website chat in Arabic, Urdu and Hindi (src/lib/i18n/chat). Downloaded only when a page
 * shows those letters; Chinese uses the system's own fonts (a web font would be megabytes).
 */
const notoArabic = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "600"],
  variable: "--font-noto-arabic",
  display: "swap",
  preload: false,
});
const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600"],
  variable: "--font-noto-devanagari",
  display: "swap",
  preload: false,
});

export const fontVariableClasses = [
  fraunces,
  playfair,
  cormorant,
  dmSerif,
  lora,
  baskerville,
  manrope,
  inter,
  dmSans,
  jakarta,
  workSans,
  nunitoSans,
  notoArabic,
  notoDevanagari,
]
  .map((f) => f.variable)
  .join(" ");

/** The face itself, without the fallback next/font adds behind it. */
const face = (f: { style: { fontFamily: string } }) => f.style.fontFamily.split(",")[0]!.trim();

/**
 * The chat's fonts, in order (globals.css `font-chat`): the body font's own face for Latin
 * letters, then Arabic and Urdu, then Hindi, then the rest of the body stack. The body font's
 * fallback (Arial) and system-ui would otherwise draw Arabic letters first, and the Noto faces
 * also carry Latin letters (next/font loads every subset), so they cannot come first.
 */
export const chatScriptFonts = [notoArabic, notoDevanagari].map(face).join(", ");

export const bodyFontFaces: Record<FontName, string> = {
  Fraunces: face(fraunces),
  "Playfair Display": face(playfair),
  "Cormorant Garamond": face(cormorant),
  "DM Serif Display": face(dmSerif),
  Lora: face(lora),
  "Libre Baskerville": face(baskerville),
  Manrope: face(manrope),
  Inter: face(inter),
  "DM Sans": face(dmSans),
  "Plus Jakarta Sans": face(jakarta),
  "Work Sans": face(workSans),
  "Nunito Sans": face(nunitoSans),
};
