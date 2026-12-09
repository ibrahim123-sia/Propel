import { describe, expect, it } from "vitest";
import { listingNoun, listingPhotoAlt, manifests, projectPhotoAlt } from "@/db/seed/photo-library";
import { demoPresets } from "@/db/seed/presets";
import { slugify } from "@/lib/slug";

describe("demo photo library", () => {
  it("writes alt text from the room and the listing", () => {
    expect(listingNoun("Apartment", 2)).toBe("two-bed apartment");
    expect(listingNoun("Apartment", 0)).toBe("studio apartment");
    expect(listingNoun("Office", null)).toBe("office");
    const flat = { noun: "two-bed apartment", area: "Dubai Marina", house: false };
    expect(listingPhotoAlt("living", flat)).toBe(
      "Living room of a two-bed apartment in Dubai Marina",
    );
    expect(listingPhotoAlt("exterior", flat)).toBe(
      "Outside the building of a two-bed apartment in Dubai Marina",
    );
    expect(
      listingPhotoAlt("exterior", { noun: "office", area: "Business Bay", house: false }),
    ).toBe("Outside the building of an office in Business Bay");
    expect(
      listingPhotoAlt("exterior", { noun: "four-bed villa", area: "Dubai Hills", house: true }),
    ).toBe("Exterior of a four-bed villa in Dubai Hills");
    expect(projectPhotoAlt("pool", { name: "Marina Crest", area: "Dubai Marina" })).toBe(
      "Residents' pool at Marina Crest, Dubai Marina",
    );
  });

  it("never uses a photo twice and only lists galleries the presets have", () => {
    const seen = new Set<string>();
    for (const [key, m] of Object.entries(manifests)) {
      const preset = demoPresets[key as keyof typeof demoPresets];
      const listingKeys = new Set(preset.listings.map((l) => slugify(l[7])));
      const projectKeys = new Set(preset.projects.map((p) => p.key));
      for (const k of Object.keys(m.listings)) expect(listingKeys.has(k), k).toBe(true);
      for (const k of Object.keys(m.projects)) expect(projectKeys.has(k), k).toBe(true);
      for (const shot of [m.listings, m.projects, m.site].flatMap((x) => Object.values(x).flat())) {
        const id = `${shot.source}:${shot.photoId}`;
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
        expect(shot.file).toMatch(/^[a-z]+\/[a-z0-9-]+\/\d{2}-[a-z0-9-]+\.webp$/);
      }
      // The cover is the outside (of the building, the house, the shop or the homes by a plot).
      for (const shots of Object.values(m.listings))
        expect(["exterior", "neighbourhood"]).toContain(shots[0]?.room);
    }
  });
});
