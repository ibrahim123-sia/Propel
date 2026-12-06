"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { adminAction } from "@/lib/actions";
import { tags } from "@/lib/cache-tags";
import { marketPresetKeys, marketPresets } from "./market-presets";
import { patchSettings } from "./mutations";
import { loadSettings } from "./queries";
import { defaultsFor } from "./schema";

/**
 * Settings -> Market -> "Start from a market": fills Market (from its defaults), the date
 * format, first day of the week and time zone (General) and the viewing days (Viewings).
 * Visitor currencies and the rental-return defaults the agency set are kept.
 */
export const applyMarketPreset = adminAction(
  z.object({ key: z.enum(marketPresetKeys) }).strict(),
  { write: true, area: "settings" },
  async ({ key }, ctx) => {
    const preset = marketPresets[key];
    const db = await getDb();
    await db.transaction(async (tx) => {
      const current = await loadSettings("market", tx);
      await patchSettings(
        tx,
        "market",
        {
          ...defaultsFor("market"),
          visitorCurrencies: current.visitorCurrencies,
          ratesUpdatedAt: current.ratesUpdatedAt,
          roi: current.roi,
          ...preset.market,
        },
        ctx.actor,
      );
      await patchSettings(tx, "general", preset.general, ctx.actor);
      await patchSettings(tx, "viewings", { workingHours: preset.workingHours }, ctx.actor);
    });
    for (const group of ["market", "general", "viewings"] as const) updateTag(tags.settings(group));
    return { key };
  },
);
