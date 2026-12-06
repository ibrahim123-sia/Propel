import { describe, expect, it } from "vitest";
import { cardsFor } from "@/features/ai/assistant/customer";
import type { ToolCallLog } from "@/features/ai/runner";

const listing = (id: string, purpose: "for sale" | "for rent") => ({
  id,
  reference: `HD-${id}`,
  title: `Two-bed apartment ${id}`,
  purpose,
});
const search = (purpose: string | undefined, listings: unknown[]): ToolCallLog => ({
  id: Math.random().toString(36),
  name: "search_listings",
  input: purpose ? { purpose } : {},
  ok: true,
  output: { listings, confidence: "high" },
});

describe("cards under the assistant's answer", () => {
  it("follow the purpose the visitor asked for, from the latest search", () => {
    const calls = [
      // A first, broad search also found homes to rent...
      search(undefined, [listing("1", "for rent"), listing("2", "for rent")]),
      // ...then the search for what the buyer asked.
      search("buy", [listing("3", "for sale"), listing("4", "for sale")]),
    ];
    expect(cardsFor("I found two homes for sale in Dubai Marina.", calls)).toEqual(["3", "4"]);
  });

  it("show named homes in the order the answer names them, never another purpose by title", () => {
    const calls = [
      search("sale", [
        listing("3", "for sale"),
        listing("4", "for sale"),
        listing("1", "for rent"),
      ]),
    ];
    expect(cardsFor("HD-4 has the view; HD-3 is cheaper. Two-bed apartment 1 too.", calls)).toEqual(
      ["4", "3"],
    );
    // Its reference written out is a deliberate choice: then it shows.
    expect(cardsFor("HD-1 is also worth a look.", calls)).toEqual(["1"]);
  });
});
