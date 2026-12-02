import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { englishAreaName, englishAreaNames } from "@/features/ai/assistant/area-aliases";
import { languageCode } from "@/features/ai/assistant/customer-tools";
import { messageLanguage, replyLanguageHint } from "@/features/ai/assistant/language";
import {
  chatDir,
  chatLocales,
  chatText,
  isChatLocale,
  pickChatLocale,
  type ChatText,
} from "@/lib/i18n/chat";
import { languageName } from "@/lib/i18n/language-name";

/** Every string in a dictionary, by its path ("notices.handover", "suggestions.0.label"). */
function strings(value: unknown, path = ""): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof value === "string") out.set(path, value);
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value))
      for (const [p, s] of strings(v, path ? `${path}.${k}` : k)) out.set(p, s);
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("the chat widget in eight languages", () => {
  const english = strings(chatText("en"));

  it.each(chatLocales.filter((l) => l !== "en"))(
    "%s has every English string, translated, with the same {placeholders}",
    (locale) => {
      const text: ChatText = chatText(locale);
      const translated = strings(text);
      expect([...translated.keys()].sort()).toEqual([...english.keys()].sort());
      for (const [path, value] of translated) {
        expect(value.trim(), `${locale} ${path}`).not.toBe("");
        expect(placeholders(value), `${locale} ${path}`).toEqual(placeholders(english.get(path)!));
      }
      // Not left in English by mistake (names like "Team" or "Name" may match in German).
      const same = [...translated].filter(([p, v]) => v === english.get(p) && v.length > 12);
      expect(same, locale).toEqual([]);
    },
  );

  it("picks the browser's language, else English", () => {
    expect(pickChatLocale(["ar-AE", "en-US"])).toBe("ar");
    expect(pickChatLocale(["es-ES", "ur_PK"])).toBe("ur");
    expect(pickChatLocale(["zh-Hans-CN"])).toBe("zh");
    expect(pickChatLocale(["es", "pt-BR"])).toBe("en");
    expect(pickChatLocale([])).toBe("en");
    expect(isChatLocale("fr")).toBe(true);
    expect(isChatLocale("xx")).toBe(false);
    expect(chatText("xx" as never)).toBe(chatText("en"));
  });

  it("runs Arabic and Urdu right to left", () => {
    expect(chatLocales.filter((l) => chatDir(l) === "rtl")).toEqual(["ar", "ur"]);
  });

  it("keeps language codes the model sends tidy, and names them for the team", () => {
    expect(languageCode("ur-latn")).toBe("ur-Latn");
    expect(languageCode("HI_LATN")).toBe("hi-Latn");
    expect(languageCode(" AR ")).toBe("ar");
    expect(languageCode("Arabic please")).toBeNull();
    expect(languageCode(undefined)).toBeNull();
    expect(languageName("ar")).toBe("Arabic");
    expect(languageName("ur-Latn")).toBe("Urdu (Latin)");
    expect(languageName(null)).toBeNull();
  });
});

describe("the language of a visitor's message (the assistant's per-turn hint)", () => {
  it.each([
    ["I want to buy a 2 bedroom apartment", "en"],
    ["أبحث عن شقة بغرفتي نوم للإيجار", "ar"],
    ["مجھے دبئی مرینا میں فلیٹ چاہیے", "ur"],
    ["Mujhe Dubai Marina mein 2 bedroom flat kiraye par chahiye", "ur-Latn"],
    ["मुझे फ्लैट चाहिए", "hi"],
    ["Ищу квартиру в аренду", "ru"],
    ["我想租一套公寓", "zh"],
    ["Je cherche un appartement à louer", "fr"],
    ["Ich suche eine Wohnung zur Miete in Dubai", "de"],
    ["ok", "unknown"],
    ["price?", "unknown"],
    ["+971501234567", "unknown"],
  ])("%s -> %s", (text, lang) => {
    expect(messageLanguage(text)).toBe(lang);
  });

  it("asks for the same letters, and keeps the language when the message has none", () => {
    expect(replyLanguageHint("Mujhe ghar chahiye")).toMatch(/Roman Urdu.*Latin letters/);
    expect(replyLanguageHint("ok")).toMatch(/keep the language and letters of your previous reply/);
  });
});

describe("Dubai areas written in other scripts (area search)", () => {
  it.each([
    ["دبي مارينا", "Dubai Marina"],
    ["دبئی مرینا", "Dubai Marina"],
    ["Дубай Марина", "Dubai Marina"],
    ["दुबई मरीना", "Dubai Marina"],
    ["迪拜码头", "Dubai Marina"],
    ["ڈاؤن ٹاؤن", "Downtown Dubai"],
    ["داون تاون", "Downtown Dubai"],
    ["النخلة", "Palm Jumeirah"],
    ["جے بی آر", "Jumeirah Beach Residence"],
    ["JBR", "Jumeirah Beach Residence"],
    ["  dubai   MARINA ", "Dubai Marina"],
  ])("%s -> %s", (written, english) => {
    expect(englishAreaName(written)).toBe(english);
  });

  it("leaves unknown places alone and offers the short English names too", () => {
    expect(englishAreaName("Abu Dhabi")).toBeNull();
    expect(englishAreaNames("ڈاؤن ٹاؤن")).toEqual(["Downtown Dubai", "downtown"]);
    expect(englishAreaNames("Abu Dhabi")).toEqual([]);
  });
});

describe("chat form errors", () => {
  it("every field error the chat schema and actions send has a translation", () => {
    const source = ["src/features/chat/schema.ts", "src/features/chat/actions.ts"]
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    const sent = [...source.matchAll(/"((?:Enter|Use at most|That number|Write your)[^"]*)"/g)].map(
      (m) => m[1]!,
    );
    expect(sent.length).toBeGreaterThan(5);
    for (const locale of chatLocales)
      for (const message of sent)
        expect(chatText(locale).validation[message], `${locale}: ${message}`).toBeTruthy();
  });
});
