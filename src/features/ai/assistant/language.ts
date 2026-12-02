/**
 * The language and script of a visitor's message, from its letters and its most common words.
 * The customer assistant gets it as a hint each turn (customer-context.md): models follow
 * "reply in Roman Urdu" far better than a general rule about scripts (2026-12-02: gpt-oss
 * answered Roman Urdu in Urdu letters without it). `unknown` means: no clear language ("ok",
 * "price?", a number), so the conversation's language stays.
 */

export type MessageLanguage = "en" | "ar" | "ru" | "hi" | "ur" | "ur-Latn" | "zh" | "fr" | "de";

const list = (...lines: string[]) => lines.join(" ").split(" ");

/** Words only one of the Latin-script languages uses ("in" is German too, so it is left out). */
const latinWords: Record<"en" | "fr" | "de" | "ur-Latn", string[]> = {
  en: list(
    "the you is and for your what would to we have are",
    "which want looking need can how much my i do any",
  ),
  fr: list(
    "vous les des est pour une votre nous avec dans quel pas",
    "je cherche appartement bonjour merci combien louer",
  ),
  de: list(
    "sie ist und die der das ihnen eine wir mit für ihr ich",
    "nicht leider keine möchten suche wohnung miete hallo",
  ),
  "ur-Latn": list(
    "hai hain aap ap ka ki ke mein chahiye kya kitna aur ko se",
    "apna apka aapka batayein kab liye mujhe mera meri naam kiraye",
    "kiraya ghar chahta chahti hum kahan nahi bhi wala wali acha theek jee ji bhai",
  ),
};

const CYRILLIC = /[Ѐ-ӿ]/g;
const DEVANAGARI = /[ऀ-ॿ]/g;
const CJK = /[一-鿿]/g;
const ARABIC_SCRIPT = /[؀-ۿ]/g;
/** Letters Urdu uses and Arabic does not: ٹ ڈ ڑ ں ے ہ ھ ۓ. */
const URDU_ONLY = /[ٹڈڑںےہھۓ]/g;

export function messageLanguage(text: string): MessageLanguage | "unknown" {
  const count = (re: RegExp) => text.match(re)?.length ?? 0;
  const scripts: [MessageLanguage, number][] = [
    ["ru", count(CYRILLIC)],
    ["hi", count(DEVANAGARI)],
    ["zh", count(CJK)],
    [count(URDU_ONLY) > 0 ? "ur" : "ar", count(ARABIC_SCRIPT)],
  ];
  const [script, letters] = scripts.sort((a, b) => b[1] - a[1])[0]!;
  if (letters >= 3) return script;
  const words = text.toLowerCase().match(/[a-zäöüßéèêàçâîôûœ]+/g) ?? [];
  if (words.length < 2) return "unknown";
  const scores = Object.entries(latinWords).map(
    ([lang, known]) => [lang, words.filter((w) => known.includes(w)).length] as const,
  );
  const [best, score] = scores.sort((a, b) => b[1] - a[1])[0]!;
  return score > 0 ? (best as MessageLanguage) : "unknown";
}

const described: Record<MessageLanguage, string> = {
  en: "English",
  ar: "Arabic (Arabic letters)",
  ru: "Russian (Cyrillic letters)",
  hi: "Hindi in Devanagari letters",
  ur: "Urdu in Urdu letters",
  "ur-Latn": "Roman Urdu / Roman Hindi in Latin letters (not Urdu or Devanagari letters)",
  zh: "Chinese (Simplified)",
  fr: "French",
  de: "German",
};

/** The line the context block carries ("Reply in: Roman Urdu ..."). */
export function replyLanguageHint(text: string): string {
  const lang = messageLanguage(text);
  return lang === "unknown"
    ? "not clear from this message: keep the language and letters of your previous reply (English if there is none), unless the message is plainly in another language"
    : `${described[lang]}, the language and letters of this message`;
}
