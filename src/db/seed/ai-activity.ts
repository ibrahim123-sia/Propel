import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "../client";
import type { WorkingHours } from "../schema/people";
import { aiUsage } from "../schema/ai";
import { contacts, conversations, leadEvents, leads, messages, viewings } from "../schema/crm";
import { leadStages } from "../schema/master-data";
import { agents } from "../schema/people";
import { properties } from "../schema/properties";
import { refreshLeadScore } from "@/features/leads/process";
import { manageTokenFor, manageTokenHash } from "@/features/viewings/book";
import { zonedDate, zonedTime } from "@/features/viewings/slots";
import { newId } from "@/lib/ids";
import { rng } from "./rng";
import type { SeedAiConversation } from "./types";

/**
 * The assistant at work in the demo (16 §1): conversations in the visitors' languages that
 * end with a viewing the assistant booked (this week and next) or a hand-over the team
 * answered, each with its lead answered within seconds, plus 30 days of AI usage so the AI
 * report and the dashboard show what Propel does when it is running. Rows are written
 * directly: seeding sends nothing.
 */
const SEC = 1000;
const MIN = 60 * SEC;
const DAY = 24 * 60 * MIN;

const toolSummaries: Record<string, string> = {
  search_listings: "Searched listings",
  get_listing: "Looked up a listing",
  nearby: "Checked nearby places",
  rental_return: "Worked out a rental return",
  available_slots: "Checked free viewing times",
  book_viewing: "Booked a viewing",
  request_human: "Handed over to the team",
};

const weekdays = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h! * 60 + m!;
};
const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
};
const weekdayOf = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return weekdays[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()]!;
};

export async function seedAiActivity(
  db: Db,
  options: {
    now: Date;
    timeZone: string;
    conversations: SeedAiConversation[];
    /** Viewing hours, so a booked viewing never lands on a closed day. */
    workingHours?: WorkingHours;
  },
): Promise<{ conversations: number; viewings: number }> {
  const { now, timeZone } = options;
  const r = rng(20261205);
  const stages = await db.select().from(leadStages).orderBy(asc(leadStages.sortOrder));
  const open = stages.filter((s) => s.kind === "open");
  const viewingStage = open.find((s) => /viewing/i.test(s.name)) ?? open[2] ?? open.at(-1);
  const contactedStage = open[1] ?? open[0];
  const homes = await db
    .select({
      id: properties.id,
      reference: properties.reference,
      slug: properties.slug,
      purpose: properties.purpose,
      agentId: properties.agentId,
      agentName: agents.name,
    })
    .from(properties)
    .innerJoin(agents, eq(agents.id, properties.agentId))
    .where(
      and(
        isNull(properties.deletedAt),
        isNotNull(properties.publishedAt),
        inArray(properties.status, ["available"]),
      ),
    )
    .orderBy(asc(properties.reference));
  const used = new Set<string>();

  let booked = 0;
  for (const [i, c] of options.conversations.entries()) {
    const pool = homes.filter((h) => h.purpose === c.purpose && !used.has(h.id));
    const home = pool.length ? pool[(i * 7) % pool.length]! : null;
    if (!home) continue;
    used.add(home.id);

    // The visitor's first message, at the hour the preset gives (evenings show the
    // assistant answering while the office is closed).
    let start = zonedTime(
      zonedDate(new Date(now.getTime() - c.daysAgo * DAY), timeZone),
      minutesOf(c.at),
      timeZone,
    );
    if (start.getTime() > now.getTime() - 30 * MIN) start = new Date(now.getTime() - 3 * 60 * MIN);

    // The viewing: on the day asked, moved to the next open day if the office is closed.
    let viewingAt: Date | null = null;
    if ("viewing" in c.ending) {
      let date = addDays(zonedDate(now, timeZone), c.ending.viewing.inDays);
      for (
        let k = 0;
        k < 7 && options.workingHours && !options.workingHours[weekdayOf(date)]?.length;
        k++
      )
        date = addDays(date, 1);
      viewingAt = zonedTime(date, minutesOf(c.ending.viewing.at), timeZone);
    }
    const day = viewingAt
      ? new Intl.DateTimeFormat(c.language, { weekday: "long", timeZone }).format(viewingAt)
      : "";
    const agent = home.agentName.split(/\s+/)[0]!;
    const fill = (text: string) =>
      text
        .replaceAll("{ref}", home.reference)
        .replaceAll("{agent}", agent)
        .replaceAll("{day}", day);

    const contactId = newId();
    await db.insert(contacts).values({
      id: contactId,
      name: c.who.name,
      email: c.who.email ?? null,
      phone: c.who.phone ?? null,
      whatsapp: c.channel === "whatsapp" ? (c.who.phone ?? null) : null,
      preferredContact: c.channel === "whatsapp" ? "whatsapp" : c.who.email ? "email" : "whatsapp",
      preferredLanguage: c.language,
      createdAt: start,
    });

    // Times: each assistant answer a few seconds after the visitor, the next visitor turn a
    // minute or two later.
    let t = start.getTime();
    const timed = c.lines.map((line, k) => {
      if (k > 0) t += line.who === "ai" ? r.int(5, 25) * SEC : r.int(60, 180) * SEC;
      return { ...line, at: new Date(t) };
    });
    const firstAnswer = timed.find((l) => l.who === "ai")!.at;
    const lastLine = timed.at(-1)!.at;
    const handover = "handover" in c.ending ? c.ending.handover : null;
    const replyAt = handover ? new Date(lastLine.getTime() + r.int(18, 55) * MIN) : null;
    const lastActivity = replyAt ?? lastLine;

    const leadId = newId();
    const stage = viewingAt ? viewingStage : contactedStage;
    await db.insert(leads).values({
      id: leadId,
      contactId,
      type: c.purpose === "rent" ? "tenant" : "buyer",
      stageId: stage?.id ?? null,
      status: "open",
      source: c.source,
      sourceDetail: c.sourceDetail ?? (c.source === "chat" ? "website assistant" : null),
      firstTouch:
        c.channel === "web_chat"
          ? { channel: "direct", landing_path: `/property/${home.slug}`, at: start.toISOString() }
          : null,
      lastTouch:
        c.channel === "web_chat"
          ? { channel: "direct", landing_path: `/property/${home.slug}`, at: start.toISOString() }
          : null,
      propertyIds: [home.id],
      requirements: { purpose: c.purpose },
      agentId: home.agentId,
      firstResponseAt: firstAnswer,
      lastActivityAt: lastActivity,
      createdAt: start,
    });

    const [conv] = await db
      .insert(conversations)
      .values({
        channel: c.channel,
        contactId,
        leadId,
        status: handover ? "human" : "ai",
        externalId: c.channel === "whatsapp" ? c.who.phone!.replace(/\D/g, "") : null,
        lastMessageAt: lastActivity,
        unreadCount: 0,
        waWindowExpiresAt:
          c.channel === "whatsapp"
            ? new Date(
                timed
                  .filter((l) => l.who === "visitor")
                  .at(-1)!
                  .at.getTime() + DAY,
              )
            : null,
        createdAt: start,
      })
      .returning({ id: conversations.id });
    let lastInId: string | null = null;
    for (const line of timed) {
      const id = newId();
      await db.insert(messages).values({
        id,
        conversationId: conv!.id,
        direction: line.who === "visitor" ? "in" : "out",
        sender: line.who === "visitor" ? "customer" : "ai",
        body: fill(line.body),
        toolCalls: (line.tools ?? []).map((tool) => ({
          tool,
          summary: `${toolSummaries[tool] ?? tool}${/listing|slots|viewing/.test(tool) ? ` (${home.reference})` : ""}`,
        })),
        status: line.who === "visitor" ? "read" : "sent",
        inReplyTo: line.who === "ai" ? lastInId : null,
        createdAt: line.at,
      });
      if (line.who === "visitor") lastInId = id;
    }
    if (handover && replyAt)
      await db.insert(messages).values({
        conversationId: conv!.id,
        direction: "out",
        sender: "admin",
        body: fill(handover.reply),
        status: "read",
        createdAt: replyAt,
      });

    const events: Array<typeof leadEvents.$inferInsert> = [
      {
        leadId,
        type: "created",
        body: fill(c.lines[0]!.body),
        meta: { source: c.source, sourceDetail: c.sourceDetail ?? null, propertyId: home.id },
        actorType: "customer",
        createdAt: start,
      },
      {
        leadId,
        type: "assigned",
        meta: { agentId: home.agentId, rule: "listing_agent" },
        actorType: "system",
        createdAt: start,
      },
      {
        leadId,
        type: c.channel === "whatsapp" ? "whatsapp_out" : "chat",
        body: fill(timed.find((l) => l.who === "ai")!.body),
        meta: { auto: true, language: c.language },
        actorType: "ai",
        createdAt: firstAnswer,
      },
    ];
    if (handover)
      events.push({
        leadId,
        type: "note",
        body: `Handed over by the assistant: ${handover.reason}.`,
        actorType: "ai",
        createdAt: lastLine,
      });

    if (viewingAt) {
      const id = newId();
      await db.insert(viewings).values({
        id,
        leadId,
        contactId,
        propertyId: home.id,
        agentId: home.agentId,
        type: "in_person",
        startsAt: viewingAt,
        endsAt: new Date(viewingAt.getTime() + 30 * MIN),
        status: "confirmed",
        manageTokenHash: await manageTokenHash(await manageTokenFor(id)),
        source: c.channel === "whatsapp" ? "whatsapp" : "chat",
        createdAt: lastLine,
      });
      events.push(
        {
          leadId,
          type: "viewing_booked",
          meta: { viewingId: id, startsAt: viewingAt.toISOString(), by: "ai" },
          actorType: "ai",
          createdAt: lastLine,
        },
        {
          leadId,
          type: "stage_changed",
          meta: { to: { id: stage!.id, name: stage!.name }, kind: "open" },
          actorType: "ai",
          createdAt: lastLine,
        },
      );
      booked++;
    }
    await db.insert(leadEvents).values(events);
    await refreshLeadScore(db, leadId, now);
  }

  // 30 days of assistant use: a few cents a day, as gpt-oss on Workers AI costs.
  const today = zonedDate(now, timeZone);
  const usage: Array<typeof aiUsage.$inferInsert> = [];
  for (let d = 0; d < 30; d++) {
    const date = addDays(today, -d);
    const chats = r.int(12, 34);
    const wa = r.int(3, 11);
    for (const [feature, requests] of [
      ["customer_chat", chats],
      ["whatsapp", wa],
      ["scoring", r.int(2, 8)],
    ] as const)
      usage.push({
        date,
        feature,
        model: "@cf/openai/gpt-oss-120b",
        requests,
        inputTokens: requests * r.int(3200, 4200),
        outputTokens: requests * r.int(180, 320),
        // About $0.002 a reply.
        costEstimateMicros: requests * r.int(1700, 2300),
      });
  }
  await db.insert(aiUsage).values(usage);

  return { conversations: options.conversations.length, viewings: booked };
}

/**
 * Follow-ups at work (Settings -> Leads, on in the demo): a few quiet leads mid-sequence, one
 * that replied after a follow-up and one that booked a viewing after it.
 */
export async function seedFollowups(db: Db, options: { now: Date }): Promise<number> {
  const { now } = options;
  const rows = await db
    .select({ id: leads.id, createdAt: leads.createdAt, stage: leadStages.name })
    .from(leads)
    .leftJoin(leadStages, eq(leadStages.id, leads.stageId))
    .where(and(eq(leads.status, "open"), inArray(leads.source, ["form", "portal", "tour"])))
    .orderBy(asc(leads.createdAt));
  const quiet = rows.filter((r) => !/viewing|offer/i.test(r.stage ?? "")).slice(0, 5);
  for (const [i, lead] of quiet.entries()) {
    const started = new Date(now.getTime() - (6 - i) * DAY);
    const sent = i < 2 ? 2 : 1;
    const replied = i === 3;
    const events: Array<typeof leadEvents.$inferInsert> = Array.from({ length: sent }, (_, k) => ({
      leadId: lead.id,
      type: "followup" as const,
      body: `Follow-up ${k + 1} sent by ${k === 0 ? "whatsapp" : "email"}.`,
      meta: { status: "sent", step: k + 1, channel: k === 0 ? "whatsapp" : "email" },
      actorType: "system" as const,
      createdAt: new Date(started.getTime() + k * 2 * DAY),
    }));
    if (replied)
      events.push({
        leadId: lead.id,
        type: "followup",
        body: "Follow-ups stopped: replied.",
        meta: { status: "stopped", reason: "replied" },
        actorType: "system",
        createdAt: new Date(started.getTime() + DAY),
      });
    await db.insert(leadEvents).values(events);
    await db
      .update(leads)
      .set({
        followupStep: sent,
        followupStartedAt: started,
        followupNextAt: replied ? null : new Date(now.getTime() + (i + 1) * DAY),
        followupStoppedAt: replied ? new Date(started.getTime() + DAY) : null,
        followupStopReason: replied ? "replied" : null,
      })
      .where(eq(leads.id, lead.id));
  }
  return quiet.length;
}
