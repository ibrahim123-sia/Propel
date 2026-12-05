import { beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { contacts, conversations, leadEvents, leads, messages } from "@/db/schema/crm";
import { emailLog } from "@/db/schema/system";
import { optOutOfFollowups, runFollowups } from "@/features/leads/followups";
import { patchSettings } from "@/features/settings/mutations";
import { newId } from "@/lib/ids";
import { truncate } from "../helpers/db";

const system = { type: "system" as const, id: null };
// Saturday 5 Dec 2026, 14:00 in Dubai.
const afternoon = new Date("2026-12-05T10:00:00Z");

async function quietLead(createdAt: Date) {
  const db = await getDb();
  const contactId = newId();
  const leadId = newId();
  await db.insert(contacts).values({
    id: contactId,
    name: "Sara Khan",
    email: "sara@example.com",
    preferredContact: "email",
  });
  await db.insert(leads).values({ id: leadId, contactId, source: "form", createdAt });
  return { db, contactId, leadId };
}

const events = async (leadId: string) =>
  (await getDb())
    .select({ body: leadEvents.body, meta: leadEvents.meta })
    .from(leadEvents)
    .where(and(eq(leadEvents.leadId, leadId), eq(leadEvents.type, "followup")));

describe("follow-up sequences (Settings -> Leads)", () => {
  beforeEach(async () => {
    await truncate(
      "lead_events",
      "messages",
      "conversations",
      "leads",
      "contacts",
      "email_log",
      "job_runs",
      "settings",
    );
    const db = await getDb();
    await patchSettings(db, "general", { timeZone: "Asia/Dubai" }, system);
    await patchSettings(
      db,
      "leads",
      {
        followUps: {
          enabled: true,
          requireConsent: false,
          steps: [
            { afterDays: 1, channel: "whatsapp", template: "followup.check_in" },
            { afterDays: 3, channel: "email", template: "followup.homes" },
          ],
        },
      },
      system,
    );
  });

  it("sends a due step once, by email when WhatsApp is off, and logs it", async () => {
    const { db, leadId } = await quietLead(new Date("2026-12-03T10:00:00Z"));
    expect(await runFollowups(db, afternoon)).toMatchObject({ sent: 1 });
    // Again in the same run window: nothing more (the step was claimed).
    expect(await runFollowups(db, afternoon)).toMatchObject({ sent: 0 });
    const mails = await db.select({ template: emailLog.template, to: emailLog.to }).from(emailLog);
    expect(mails).toEqual([{ template: "followup.check_in", to: "sara@example.com" }]);
    const [lead] = await db.select().from(leads).where(eq(leads.id, leadId));
    expect(lead).toMatchObject({ followupStep: 1, followupStoppedAt: null });
    expect(lead!.followupNextAt).toEqual(new Date("2026-12-06T10:00:00Z"));
    expect((await events(leadId)).map((e) => e.meta)).toEqual([
      expect.objectContaining({ status: "sent", step: 1, channel: "email" }),
    ]);
  });

  it("waits for 09:00 when a step falls in quiet hours", async () => {
    const { db, leadId } = await quietLead(new Date("2026-12-03T10:00:00Z"));
    // 22:30 in Dubai.
    expect(await runFollowups(db, new Date("2026-12-05T18:30:00Z"))).toMatchObject({
      sent: 0,
      waiting: 1,
    });
    const [lead] = await db.select().from(leads).where(eq(leads.id, leadId));
    expect(lead!.followupNextAt).toEqual(new Date("2026-12-06T05:00:00Z"));
  });

  it("stops when the lead replies, and when they opt out", async () => {
    const { db, leadId, contactId } = await quietLead(new Date("2026-12-03T10:00:00Z"));
    await runFollowups(db, afternoon);
    const [conv] = await db
      .insert(conversations)
      .values({ channel: "email", contactId, leadId })
      .returning({ id: conversations.id });
    await db.insert(messages).values({
      conversationId: conv!.id,
      direction: "in",
      sender: "customer",
      body: "Yes, still looking!",
      createdAt: new Date("2026-12-05T12:00:00Z"),
    });
    const later = new Date("2026-12-08T10:00:00Z");
    expect(await runFollowups(db, later)).toMatchObject({ stopped: 1, sent: 0 });
    const [lead] = await db.select().from(leads).where(eq(leads.id, leadId));
    expect(lead).toMatchObject({ followupStopReason: "replied" });

    const other = await quietLead(new Date("2026-12-03T10:00:00Z"));
    await runFollowups(db, afternoon);
    await optOutOfFollowups(db, other.contactId, afternoon);
    const [stopped] = await db.select().from(leads).where(eq(leads.id, other.leadId));
    expect(stopped).toMatchObject({ followupStopReason: "opted out" });
    expect(await runFollowups(db, later)).toMatchObject({ sent: 0 });
  });

  it("does nothing while follow-ups are off", async () => {
    const { db } = await quietLead(new Date("2026-12-03T10:00:00Z"));
    await patchSettings(
      db,
      "leads",
      { followUps: { enabled: false, requireConsent: false, steps: [] } },
      system,
    );
    expect(await runFollowups(db, afternoon)).toEqual({
      sent: 0,
      skipped: 0,
      stopped: 0,
      waiting: 0,
    });
  });
});
