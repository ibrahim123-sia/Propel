import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { searchListingsTool } from "@/features/ai/assistant/customer-tools";
import { findLocations } from "@/features/ai/assistant/lookup";
import { evalWorldTables, seedEvalWorld, type EvalWorld } from "../ai/fixtures";
import { truncate } from "../helpers/db";

/**
 * A visitor writes the area in Arabic, Urdu, Russian or Hindi and the model passes it to the
 * search as written: the search still uses the stored English area (area-aliases.ts). The
 * eval world names its areas "Dubai Marina", "Downtown" and "Dubai Hills".
 */
describe("area search with names in other scripts", () => {
  let world: EvalWorld;
  beforeEach(async () => {
    await truncate(...evalWorldTables, "agents");
    world = await seedEvalWorld(await getDb());
  });

  const search = async (input: Record<string, unknown>) => {
    const db = await getDb();
    const ctx = {
      db,
      actor: { type: "visitor" as const, visitorId: null },
      feature: "customer_chat",
    };
    return (await searchListingsTool.run(input as never, ctx as never)) as {
      confidence: string;
      listings: { id: string }[];
      unknownAreas?: string[];
    };
  };

  it("finds the stored area for every way of writing it", async () => {
    const db = await getDb();
    for (const written of ["دبي مارينا", "دبئی مرینا", "Дубай Марина", "दुबई मरीना"])
      expect((await findLocations(db, [written]))[0]?.id, written).toBe(world.locations.marina);
    for (const written of ["ڈاؤن ٹاؤن", "Даунтаун", "Downtown Dubai"])
      expect((await findLocations(db, [written]))[0]?.id, written).toBe(world.locations.downtown);
    expect((await findLocations(db, ["دبي هيلز"]))[0]?.id).toBe(world.locations.hills);
    expect(await findLocations(db, ["أبوظبي"])).toEqual([]);
  });

  it("returns the same listings as the English name, with no unknown area", async () => {
    const english = await search({ purpose: "sale", areas: ["Dubai Marina"] });
    expect(english.listings.map((l) => l.id)).toContain(world.listings.marinaSeaView.id);
    for (const written of ["دبي مارينا", "دبئی مرینا", "Дубай Марина"]) {
      const res = await search({ purpose: "sale", areas: [written] });
      expect(res.listings.map((l) => l.id).sort(), written).toEqual(
        english.listings.map((l) => l.id).sort(),
      );
      expect(res.unknownAreas, written).toBeUndefined();
    }
    const rent = await search({ purpose: "rent", areas: ["ڈاؤن ٹاؤن"] });
    expect(rent.listings.map((l) => l.id)).toContain(world.listings.downtownStudio.id);
  });

  it("still says so for an area the agency does not have", async () => {
    expect(await search({ purpose: "sale", areas: ["أبوظبي"] })).toMatchObject({
      confidence: "none",
      listings: [],
    });
  });
});
