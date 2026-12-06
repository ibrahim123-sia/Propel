import { describe, expect, it } from "vitest";
import { linkParts, plainHyphens } from "@/lib/chat-text";

describe("assistant text clean-up", () => {
  it("turns non-breaking and other dashes inside words into a plain hyphen", () => {
    expect(plainHyphens("HD‑1396 ist eine 2‑Zimmer‐Wohnung")).toBe(
      "HD-1396 ist eine 2-Zimmer-Wohnung",
    );
    expect(plainHyphens("Mon–Fri")).toBe("Mon-Fri");
    // A dash between words keeps its spaces (and stays a dash).
    expect(plainHyphens("Marina – sea view")).toBe("Marina – sea view");
    expect(plainHyphens("https://x.example/viewings/ab‑cd")).toBe(
      "https://x.example/viewings/ab-cd",
    );
  });

  it("finds web addresses without the punctuation after them", () => {
    expect(linkParts("Manage it here: https://x.example/viewings/abc123. Thanks!")).toEqual([
      { text: "Manage it here: " },
      { url: "https://x.example/viewings/abc123" },
      { text: ". Thanks!" },
    ]);
    expect(linkParts("No links")).toEqual([{ text: "No links" }]);
  });
});
