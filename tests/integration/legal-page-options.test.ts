import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/db/client";
import { pages } from "@/db/schema/cms";
import { linkablePages } from "@/features/cms/page-admin";
import { newId } from "@/lib/ids";
import { truncate } from "../helpers/db";

describe("Settings -> Legal page choices", () => {
  beforeEach(() => truncate("pages"));

  it("lists published pages, and a chosen page even when it is not published", async () => {
    const db = await getDb();
    const [privacy, terms, draft, gone] = [newId(), newId(), newId(), newId()];
    await db.insert(pages).values([
      {
        id: privacy,
        title: "Privacy policy",
        slug: "privacy",
        status: "published",
        template: "legal",
      },
      { id: terms, title: "Terms of use", slug: "terms", status: "published", template: "legal" },
      { id: draft, title: "Cookie policy", slug: "cookies", status: "draft", template: "legal" },
      { id: gone, title: "Old page", slug: "old", status: "published", deletedAt: new Date() },
    ]);
    expect(await linkablePages(db)).toEqual([
      { id: privacy, title: "Privacy policy" },
      { id: terms, title: "Terms of use" },
    ]);
    expect((await linkablePages(db, [draft, null])).map((p) => p.title)).toEqual([
      "Cookie policy (not published)",
      "Privacy policy",
      "Terms of use",
    ]);
  });
});
