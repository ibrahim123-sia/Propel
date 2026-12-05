import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { users } from "@/db/schema/auth";
import { contacts } from "@/db/schema/crm";
import { leadStages } from "@/db/schema/master-data";
import { properties } from "@/db/schema/properties";
import { settings } from "@/db/schema/system";
import { removeDemoData, setUpBaseData } from "@/db/seed/empty";
import { truncate } from "../helpers/db";

describe("fresh install and removing the demo (delivery kit)", () => {
  beforeEach(() => truncate("users", "contacts", "properties", "lead_stages", "settings"));

  it("base data is the pipeline stages, added once", async () => {
    const db = await getDb();
    expect(await setUpBaseData(db)).toEqual({ stages: 6 });
    expect(await setUpBaseData(db)).toEqual({ stages: 0 });
    expect(await db.select().from(leadStages)).toHaveLength(6);
  });

  it("removes demo listings, people and logins, keeps real admins and settings", async () => {
    const db = await getDb();
    await db.insert(users).values([
      { name: "Demo owner", email: "admin@demo.propel", role: "admin" },
      { name: "Real owner", email: "owner@agency.example", role: "admin" },
    ]);
    await db.insert(contacts).values({ name: "Demo buyer" });
    await db.insert(properties).values({
      reference: "HD-1001",
      title: "Demo home",
      slug: "demo-home",
      purpose: "sale",
      status: "available",
      price: 100_000_000,
      currency: "AED",
    });
    await db.insert(settings).values([
      { group: "demo", value: { preset: "haven-dune" } },
      { group: "general", value: { agencyName: "Real Agency" } },
    ]);
    expect(await removeDemoData(db)).toMatchObject({ logins: 1 });
    expect((await db.select({ email: users.email }).from(users)).map((u) => u.email)).toEqual([
      "owner@agency.example",
    ]);
    expect(await db.select().from(contacts)).toHaveLength(0);
    expect(await db.select().from(properties)).toHaveLength(0);
    expect((await db.select({ group: settings.group }).from(settings)).map((s) => s.group)).toEqual(
      ["general"],
    );
    expect(await db.select().from(leadStages)).toHaveLength(6);
  });
});
