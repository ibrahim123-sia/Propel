import { describe, expect, it } from "vitest";
import { missingTexts, translatedLocales } from "@/lib/i18n/texts";

describe("site texts per language", () => {
  it.each(["ar", "de", "ru", "hi"] as const)("%s has every public text", (locale) => {
    expect(missingTexts(locale)).toEqual([]);
  });

  it("offers only complete languages", () => {
    expect(translatedLocales).toEqual(expect.arrayContaining(["en", "ar", "de", "ru", "hi"]));
    expect(translatedLocales).not.toContain("zh");
  });
});
