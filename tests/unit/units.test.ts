import { describe, expect, it } from "vitest";
import { textsFor } from "@/lib/i18n/texts";
import { formatArea, formatDistance, formatDuration } from "@/lib/units";

describe("unit formatting", () => {
  it("is English by default", () => {
    expect(formatArea(100, "sqft")).toBe("1,076 sq ft");
    expect(formatDistance(590, "km")).toBe("590 m");
    expect(formatDistance(4400, "km")).toBe("4.4 km");
    expect(formatDuration(65 * 60)).toBe("1 h 5 min");
  });

  it("uses the page's words", () => {
    const ru = textsFor("ru").search.units;
    expect(formatArea(100, "sqm", ru)).toBe("100 м²");
    expect(formatDistance(4400, "km", ru)).toBe("4.4 км");
    expect(formatDuration(240, ru)).toBe("4 мин");
  });
});
