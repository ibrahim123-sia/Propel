import { describe, expect, it } from "vitest";
import { localeDir, localePath, localizeHtmlLinks, splitLocale } from "@/lib/i18n/locales";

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

describe("links in a language", () => {
  it("never prefix files, route handlers or a path already in the language", () => {
    expect(localePath("ar", "/api/brochure/listing/1")).toBe("/api/brochure/listing/1");
    expect(localePath("ar", "/media/2026/a.jpg")).toBe("/media/2026/a.jpg");
    expect(localePath("ar", "/feeds/bayut.xml")).toBe("/feeds/bayut.xml");
    expect(localePath("ar", "/ar/property/x")).toBe("/ar/property/x");
    expect(localePath("ar", "/insights/x?page=2")).toBe("/ar/insights/x?page=2");
  });
});

describe("links inside rich text", () => {
  it("keep the page's language for site pages only", () => {
    const html =
      '<a href="/property/x-hd-1">a</a> <a href="https://example.com/">b</a> <a href="//cdn.x/y">c</a> <a href="/media/p.jpg">d</a> <a href="/ar/buy">e</a>';
    expect(localizeHtmlLinks(html, "ar")).toBe(
      '<a href="/ar/property/x-hd-1">a</a> <a href="https://example.com/">b</a> <a href="//cdn.x/y">c</a> <a href="/media/p.jpg">d</a> <a href="/ar/buy">e</a>',
    );
    expect(localizeHtmlLinks(html, "en")).toBe(html);
  });
});
