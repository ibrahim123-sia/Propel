import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db/client";
import { marketPresetKeys, marketPresets } from "@/features/settings/market-presets";
import { applyMarketPreset } from "@/features/settings/preset-actions";
import { loadSettings } from "@/features/settings/queries";
import { defaultsFor, parseGroupInput } from "@/features/settings/schema";
import { truncate } from "../helpers/db";

vi.mock("@/lib/auth/guards", () => import("../helpers/admin-guards-mock"));
vi.mock("next/cache", async (orig) => ({
  ...((await orig()) as object),
  updateTag: () => undefined,
}));

describe("market presets (Settings -> Market)", () => {
  beforeEach(() => truncate("settings", "audit_log"));

  it("every preset is a valid set of settings", () => {
    for (const key of marketPresetKeys) {
      const p = marketPresets[key];
      expect(
        parseGroupInput("market", { ...defaultsFor("market"), ...p.market }).success,
        key,
      ).toBe(true);
      expect(
        parseGroupInput("general", { ...defaultsFor("general"), ...p.general }).success,
        key,
      ).toBe(true);
      expect(
        parseGroupInput("viewings", { ...defaultsFor("viewings"), workingHours: p.workingHours })
          .success,
        key,
      ).toBe(true);
    }
  });

  it("fills market, date and working-day settings, keeping what the agency set elsewhere", async () => {
    const db = await getDb();
    expect(await applyMarketPreset({ key: "uk" })).toMatchObject({ ok: true });
    const [market, general, viewings] = [
      await loadSettings("market", db),
      await loadSettings("general", db),
      await loadSettings("viewings", db),
    ];
    expect(market).toMatchObject({
      baseCurrency: { code: "GBP", symbol: "£" },
      areaUnit: "sqft",
      distanceUnit: "mi",
      rentPeriod: "month",
      phoneCountryCode: "+44",
    });
    expect(general).toMatchObject({ dateFormat: "dd/MM/yyyy", timeZone: "Europe/London" });
    expect(viewings.workingHours.sun).toEqual([]);
    expect(viewings.workingHours.sat).toEqual([["10:00", "16:00"]]);
    // Generic goes back to the market-neutral defaults.
    await applyMarketPreset({ key: "generic" });
    expect((await loadSettings("market", db)).baseCurrency.code).toBe("USD");
  });
});
