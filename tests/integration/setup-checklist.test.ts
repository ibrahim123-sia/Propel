import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { agents } from "@/db/schema/people";
import { patchSettings } from "@/features/settings/mutations";
import { setupSteps } from "@/features/setup/checklist";
import { truncate } from "../helpers/db";

const system = { type: "system" as const, id: null };

describe("first-run setup checklist", () => {
  beforeEach(() => truncate("settings", "agents", "properties"));

  it("starts with everything to do, and ticks steps from the data", async () => {
    const db = await getDb();
    const done = async () =>
      (await setupSteps(db, { twoFactorEnabled: false })).filter((s) => s.done).map((s) => s.key);
    expect(await done()).toEqual(["languages"]);
    await patchSettings(db, "market", { countryCode: "GB", countryName: "United Kingdom" }, system);
    await db.insert(agents).values({ name: "Sara Khan", slug: "sara-khan" });
    await patchSettings(db, "modules", { blog: false }, system);
    expect(await done()).toEqual(["market", "languages", "modules", "agents"]);
    expect((await setupSteps(db, { twoFactorEnabled: false })).map((s) => s.key)).toHaveLength(12);
  });
});
