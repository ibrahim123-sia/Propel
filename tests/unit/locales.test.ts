import { describe, expect, it } from "vitest";
import { localeDir, localePath, splitLocale } from "@/lib/i18n/locales";

describe("site languages", () => {
  it("prefixes every language but English", () => {
    expect(localePath("en", "/buy")).toBe("/buy");
    expect(localePath("ar", "/buy")).toBe("/ar/buy");
    expect(localePath("ar", "/")).toBe("/ar");
    expect(localePath("ar", "/?q=1")).toBe("/ar?q=1");
    // Other sites and protocol-relative addresses stay as they are.
    expect(localePath("ar", "https://example.com/x")).toBe("https://example.com/x");
    expect(localePath("ar", "//example.com/x")).toBe("//example.com/x");
    expect(localePath("ar", "#main")).toBe("#main");
  });

  it("reads the language from a path", () => {
    expect(splitLocale("/ar/buy/dubai-marina")).toEqual({
      locale: "ar",
      path: "/buy/dubai-marina",
    });
    expect(splitLocale("/ar")).toEqual({ locale: "ar", path: "/" });
    expect(splitLocale("/buy")).toEqual({ locale: "en", path: "/buy" });
    // A page whose slug only starts like a code is not a language.
    expect(splitLocale("/arabian-ranches")).toEqual({ locale: "en", path: "/arabian-ranches" });
  });

  it("reads Arabic and Urdu right to left", () => {
    expect(localeDir("ar")).toBe("rtl");
    expect(localeDir("ur")).toBe("rtl");
    expect(localeDir("ru")).toBe("ltr");
  });
});
