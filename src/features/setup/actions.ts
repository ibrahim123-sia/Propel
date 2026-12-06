"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { patchSettings } from "@/features/settings/mutations";
import { loadSettings } from "@/features/settings/queries";
import { adminAction } from "@/lib/actions";
import { tags } from "@/lib/cache-tags";

/** Skip a step of the setup checklist, bring it back, or close the checklist. */
export const updateSetupChecklist = adminAction(
  z
    .object({
      skip: z.string().max(40).optional(),
      unskip: z.string().max(40).optional(),
      closed: z.boolean().optional(),
    })
    .strict(),
  { write: true, area: "settings" },
  async (input, ctx) => {
    const db = await getDb();
    const current = await loadSettings("setup", db);
    const skipped = new Set(current.skipped);
    if (input.skip) skipped.add(input.skip);
    if (input.unskip) skipped.delete(input.unskip);
    await patchSettings(
      db,
      "setup",
      { skipped: [...skipped], closed: input.closed ?? current.closed },
      ctx.actor,
    );
    updateTag(tags.settings("setup"));
    return { ok: true };
  },
);
