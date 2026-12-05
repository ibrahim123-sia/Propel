import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { contacts, conversations, leads, messages, viewings } from "@/db/schema/crm";
import { aiImpact, aiImpactLines, insideHours, median } from "@/features/reports/ai-impact";
import { newId } from "@/lib/ids";
import { truncate } from "../helpers/db";

const tz = "Asia/Dubai";
const hours = {
  mon: [["09:00", "18:00"]],
  tue: [["09:00", "18:00"]],
  wed: [["09:00", "18:00"]],
  thu: [["09:00", "18:00"]],
  fri: [["09:00", "18:00"]],
  sat: [["10:00", "16:00"]],
  sun: [],
} as const;
const range = { from: "2026-11-30", to: "2026-12-06" };

async function lead(at: string, language: string | null) {
  const db = await getDb();
  const contactId = newId();
  const id = newId();
  await db.insert(contacts).values({ id: contactId, name: "Visitor", preferredLanguage: language });
  await db.insert(leads).values({ id, contactId, source: "chat", createdAt: new Date(at) });
  return { id, contactId };
}

async function aiReply(l: { id: string; contactId: string }, at: string) {
  const db = await getDb();
  const [conv] = await db
    .insert(conversations)
    .values({ channel: "web_chat", contactId: l.contactId, leadId: l.id })
    .returning({ id: conversations.id });
  await db.insert(messages).values({
    conversationId: conv!.id,
    direction: "out",
    sender: "ai",
    body: "Here are three homes.",
    createdAt: new Date(at),
  });
}

describe("What the AI did for you", () => {
  beforeEach(() =>
    truncate("messages", "conversations", "viewings", "leads", "contacts", "ai_usage"),
  );

  it("office hours and medians", () => {
    // Tuesday 1 Dec 2026, 22:30 and 10:00 in Dubai.
    expect(insideHours(new Date("2026-12-01T18:30:00Z"), hours as never, tz)).toBe(false);
    expect(insideHours(new Date("2026-12-01T06:00:00Z"), hours as never, tz)).toBe(true);
    // Sunday is closed.
    expect(insideHours(new Date("2026-12-06T06:00:00Z"), hours as never, tz)).toBe(false);
    expect(median([30, 10, 20])).toBe(20);
    expect(median([])).toBeNull();
  });

  it("counts from real rows, and says when there is not enough data", async () => {
    const db = await getDb();
    // Late evening: answered by the AI in 9 seconds, in Arabic.
    const late = await lead("2026-12-01T18:30:00Z", "ar");
    await aiReply(late, "2026-12-01T18:30:09Z");
    // Office hours: the AI in 20 seconds, in English.
    const day = await lead("2026-12-02T06:00:00Z", "en");
    await aiReply(day, "2026-12-02T06:00:20Z");
    // The team answered a form lead in 30 minutes.
    const form = await lead("2026-12-02T07:00:00Z", null);
    await db
      .update(leads)
      .set({ firstResponseAt: new Date("2026-12-02T07:30:00Z") })
      .where(eq(leads.id, form.id));
    // A Sunday lead nobody answered yet.
    await lead("2026-12-06T06:00:00Z", null);
    await db.insert(viewings).values({
      leadId: late.id,
      contactId: late.contactId,
      type: "in_person",
      startsAt: new Date("2026-12-03T07:00:00Z"),
      endsAt: new Date("2026-12-03T07:30:00Z"),
      status: "confirmed",
      source: "chat",
      createdAt: new Date("2026-12-01T18:35:00Z"),
    });

    const impact = await aiImpact(db, range, tz, hours as never);
    expect(impact).toMatchObject({
      setUp: true,
      outsideHours: 2,
      outsideHoursAnswered: 1,
      aiMedianSeconds: 14.5,
      teamMedianSeconds: 1800,
      viewingsBooked: 1,
      handedOver: 0,
      languages: ["ar", "en"],
      followedUp: null,
      reengaged: null,
      viewingsAfterFollowup: null,
    });
    expect(aiImpactLines(impact).map((l) => l.value)).toEqual([
      "1 of 2 answered by the AI",
      "15 sec",
      "30 min",
      "1",
      "0",
      "Arabic, English",
      "Not enough data yet",
      "Not enough data yet",
      "Not enough data yet",
    ]);
  });
});
