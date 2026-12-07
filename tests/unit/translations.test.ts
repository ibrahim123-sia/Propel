import { describe, expect, it } from "vitest";
import {
  menuLabels,
  swapNames,
  sectionTexts,
  withMenuLabels,
  withSectionTexts,
} from "@/features/translations/registry";

describe("content translations", () => {
  const sections = [
    {
      id: "s1",
      type: "hero",
      props: {
        heading: "Find your home",
        buttonHref: "/buy",
        align: "left",
        imageId: "0192f000-0000-7000-8000-000000000001",
        items: [{ title: "Sea views", href: "https://example.com" }],
      },
    },
  ];

  it("finds the texts a visitor reads in page sections, not links, ids or styles", () => {
    expect(sectionTexts(sections)).toEqual({
      "s1.heading": "Find your home",
      "s1.items.0.title": "Sea views",
    });
  });

  it("puts translated section texts in place and keeps the rest", () => {
    const [s] = withSectionTexts(sections, { "s1.heading": "ابحث عن منزلك", "s1.other": "x" });
    expect(s!.props).toEqual({ ...sections[0]!.props, heading: "ابحث عن منزلك" });
    // An empty translation shows the English.
    expect(withSectionTexts(sections, { "s1.heading": " " })[0]!.props.heading).toBe(
      "Find your home",
    );
  });

  it("translates menu labels by item id, children too", () => {
    const items = [
      { id: "a", label: "Buy", children: [{ id: "b", label: "Villas" }] },
      { id: "c", label: "Rent" },
    ];
    expect(menuLabels(items)).toEqual({ a: "Buy", b: "Villas", c: "Rent" });
    expect(withMenuLabels(items, { a: "شراء", b: "فلل" })).toEqual([
      { id: "a", label: "شراء", children: [{ id: "b", label: "فلل" }] },
      { id: "c", label: "Rent" },
    ]);
  });
});

describe("names glossary", () => {
  const glossary = { "Dubai Marina": "دبي مارينا", Apartment: "شقة", Apartments: "شقق" };

  it("swaps names exactly, keeps keys, codes and other text", () => {
    const card = {
      id: "Apartment",
      slug: "dubai-marina",
      locationName: "Dubai Marina",
      type: { name: "Apartment", slug: "apartment" },
      badges: [{ name: "Apartment" }],
      title: "Apartment in Dubai Marina",
      price: 100,
      at: new Date(0),
    };
    expect(swapNames(card, glossary)).toEqual({
      ...card,
      locationName: "دبي مارينا",
      type: { name: "شقة", slug: "apartment" },
      badges: [{ name: "شقة" }],
    });
    expect(swapNames(card, {})).toEqual(card);
  });
});
