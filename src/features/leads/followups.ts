import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { contacts, conversations, leadEvents, leads, messages, viewings } from "@/db/schema/crm";
import { leadStages } from "@/db/schema/master-data";
import { agents } from "@/db/schema/people";
import { properties } from "@/db/schema/properties";
import type { TemplateKey } from "@/features/messages/defaults";
import { loadSettings } from "@/features/settings/queries";
import type { SettingsOf } from "@/features/settings/schema";
import { siteUrl } from "@/features/site/url";
import { signToken, verifyToken } from "@/lib/signed-token";
import { matchCriteria } from "./match-criteria";
import { matchingListingIds } from "./matching";
import { customerWhatsapp, sendTemplate } from "./process";

/**
 * Automatic follow-up sequences (Settings -> Leads): when a lead goes quiet, up to five
 * messages a few days apart, on WhatsApp (an approved template outside the 24-hour window,
 * through `customerWhatsapp`, the one place that knows the rules) or email. The sequence stops
 * when the lead replies, a person writes, the stage moves to Viewing/Offer/Won/Lost, a viewing
 * is booked, the lead opts out, or consent is required and missing. Nothing is sent between
 * 21:00 and 09:00 agency time. Each step is claimed in the database before it is sent, so it
 * goes out once however many runs overlap; every step sent, skipped or stopped is on the
 * lead's timeline.
 */

const DAY = 86_400_000;
export const QUIET_FROM = 21 * 60;
export const QUIET_UNTIL = 9 * 60;
const BATCH = 200;
type FollowUps = SettingsOf<"leads">["followUps"];

/** Minutes after midnight and the date, in a time zone. */
function localClock(at: Date, timeZone: string): { minutes: number; date: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
    date: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

/**
 * The first time at or after `at` outside quiet hours (21:00-09:00 in the time zone): `at`
 * itself, or 09:00 the same or the next morning.
 */
export function outsideQuietHours(at: Date, timeZone: string): Date {
  const { minutes } = localClock(at, timeZone);
  if (minutes >= QUIET_UNTIL && minutes < QUIET_FROM) return at;
  // Minutes until 09:00: later today when before 09:00, else tomorrow.
  const wait = minutes < QUIET_UNTIL ? QUIET_UNTIL - minutes : 24 * 60 - minutes + QUIET_UNTIL;
  const next = new Date(at.getTime() + wait * 60_000);
  return new Date(Math.floor(next.getTime() / 60_000) * 60_000);
}

export type StopFacts = {
  status: "open" | "won" | "lost";
  stageName: string | null;
  repliedSinceStart: boolean;
  personWroteSinceStart: boolean;
  viewingBooked: boolean;
  optedOut: boolean;
  consentMissing: boolean;
};

/** Why the sequence must stop for this lead, or null to carry on. */
export function stopReason(f: StopFacts): string | null {
  if (f.optedOut) return "opted out";
  if (f.consentMissing) return "no marketing consent";
  if (f.status !== "open") return f.status === "won" ? "won" : "lost";
  if (f.stageName && /viewing|offer/i.test(f.stageName)) return `stage ${f.stageName}`;
  if (f.viewingBooked) return "viewing booked";
  if (f.repliedSinceStart) return "replied";
  if (f.personWroteSinceStart) return "a person wrote";
  return null;
}

/** When step `index` is due: its days after the lead's last message (the quiet start). */
export function stepDueAt(steps: FollowUps["steps"], index: number, quietSince: Date): Date | null {
  const step = steps[index];
  return step ? new Date(quietSince.getTime() + step.afterDays * DAY) : null;
}

/** "Stop these messages" in follow-up emails: a signed link, valid for a year. */
export function followupStopToken(contactId: string): Promise<string> {
  return signToken("followup-stop", { c: contactId }, 365 * 86_400);
}

/** The unsubscribe link and WhatsApp "STOP": no more follow-ups to this contact. */
export async function optOutOfFollowups(
  db: DbOrTx,
  contactId: string,
  now = new Date(),
  via = "unsubscribe link",
): Promise<void> {
  await db
    .update(contacts)
    .set({ followupsOptOutAt: now })
    .where(and(eq(contacts.id, contactId), eq(contacts.agencyId, currentAgencyId())));
  const stopped = await db
    .update(leads)
    .set({ followupStoppedAt: now, followupStopReason: "opted out", followupNextAt: null })
    .where(
      and(
        eq(leads.contactId, contactId),
        eq(leads.agencyId, currentAgencyId()),
        isNull(leads.followupStoppedAt),
        sql`${leads.followupStartedAt} is not null`,
      ),
    )
    .returning({ id: leads.id });
  if (stopped.length)
    await db.insert(leadEvents).values(
      stopped.map((l) => ({
        leadId: l.id,
        type: "followup" as const,
        body: `Follow-ups stopped: opted out (${via}).`,
        meta: { status: "stopped", reason: "opted out" },
        actorType: "customer" as const,
        createdAt: now,
      })),
    );
}

export async function readFollowupStopToken(token: string | null | undefined) {
  const p = await verifyToken<{ c: string }>("followup-stop", token);
  return p?.c ?? null;
}

/** WhatsApp replies that mean "stop writing to me". */
export function isStopWord(text: string): boolean {
  return /^\s*(stop|unsubscribe|stop all|توقف|إيقاف|الغاء|стоп|बंद|بند)\s*[.!]?\s*$/i.test(text);
}

type Candidate = {
  id: string;
  contactId: string;
  createdAt: Date;
  status: "open" | "won" | "lost";
  stageName: string | null;
  step: number;
  startedAt: Date | null;
  requirements: (typeof leads.$inferSelect)["requirements"];
  propertyIds: string[];
  agentName: string | null;
  contact: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    preferredContact: string | null;
    marketingConsent: boolean;
    optOutAt: Date | null;
  };
};

/** The lead's last message to us (or when it came in): the start of the quiet. */
async function quietSince(db: DbOrTx, lead: Candidate): Promise<Date> {
  const [msg] = await db
    .select({ at: messages.createdAt })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(
      and(
        eq(messages.direction, "in"),
        or(eq(conversations.leadId, lead.id), eq(conversations.contactId, lead.contactId)),
      ),
    )
    .orderBy(desc(messages.createdAt))
    .limit(1);
  const [evt] = await db
    .select({ at: leadEvents.createdAt })
    .from(leadEvents)
    .where(and(eq(leadEvents.leadId, lead.id), eq(leadEvents.actorType, "customer")))
    .orderBy(desc(leadEvents.createdAt))
    .limit(1);
  return new Date(
    Math.max(lead.createdAt.getTime(), msg?.at.getTime() ?? 0, evt?.at.getTime() ?? 0),
  );
}

async function factsFor(
  db: DbOrTx,
  lead: Candidate,
  settings: FollowUps,
  since: Date,
): Promise<StopFacts> {
  const started = lead.startedAt;
  const [booked] = await db
    .select({ id: viewings.id })
    .from(viewings)
    .where(
      and(
        eq(viewings.leadId, lead.id),
        inArray(viewings.status, ["requested", "confirmed", "done"]),
      ),
    )
    .limit(1);
  let personWrote = false;
  if (started) {
    const [admin] = await db
      .select({ id: messages.id })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .where(
        and(
          eq(messages.sender, "admin"),
          gt(messages.createdAt, started),
          or(eq(conversations.leadId, lead.id), eq(conversations.contactId, lead.contactId)),
        ),
      )
      .limit(1);
    const [logged] = await db
      .select({ id: leadEvents.id })
      .from(leadEvents)
      .where(
        and(
          eq(leadEvents.leadId, lead.id),
          eq(leadEvents.actorType, "admin"),
          inArray(leadEvents.type, ["call", "email_sent", "whatsapp_out"]),
          gt(leadEvents.createdAt, started),
        ),
      )
      .limit(1);
    personWrote = Boolean(admin || logged);
  }
  return {
    status: lead.status,
    stageName: lead.stageName,
    repliedSinceStart: Boolean(started && since > started),
    personWroteSinceStart: personWrote,
    viewingBooked: Boolean(booked),
    optedOut: Boolean(lead.contact.optOutAt),
    consentMissing: settings.requireConsent && !lead.contact.marketingConsent,
  };
}

async function timeline(
  db: DbOrTx,
  leadId: string,
  now: Date,
  body: string,
  meta: Record<string, unknown>,
) {
  await db.insert(leadEvents).values({
    leadId,
    type: "followup",
    body,
    meta,
    actorType: "system",
    createdAt: now,
  });
}

/** Up to three homes that fit the lead, one per line with their link. */
async function homesFor(db: DbOrTx, lead: Candidate): Promise<string> {
  const market = await loadSettings("market", db);
  const rates = {
    base: market.baseCurrency,
    others: market.visitorCurrencies.filter((c) => c.code !== market.baseCurrency.code),
  };
  const ids = await matchingListingIds(db, matchCriteria(lead.requirements, rates), market, {
    exclude: lead.propertyIds,
    limit: 3,
  });
  if (ids.length === 0) return siteUrl("/buy");
  const rows = await db
    .select({ reference: properties.reference, title: properties.title, slug: properties.slug })
    .from(properties)
    .where(inArray(properties.id, ids));
  return rows
    .map((r) => `• ${r.title} (${r.reference}): ${siteUrl(`/property/${r.slug}`)}`)
    .join("\n");
}

/** Sends one step: the step's channel first, else the other one; null when neither can go. */
async function sendStep(
  db: DbOrTx,
  lead: Candidate,
  step: FollowUps["steps"][number],
  index: number,
  agency: string,
): Promise<{ channel: "whatsapp" | "email" } | { skipped: string }> {
  const key = step.template as TemplateKey;
  const firstName = lead.contact.name.split(/\s+/)[0] ?? lead.contact.name;
  const vars: Record<string, string | null> = {
    name: firstName,
    agent: lead.agentName?.split(/\s+/)[0] ?? agency,
    agency,
    url: siteUrl("/buy"),
    homes: key === "followup.homes" ? await homesFor(db, lead) : null,
    unsubscribeUrl: siteUrl(
      `/api/followups/stop?t=${encodeURIComponent(await followupStopToken(lead.contactId))}`,
    ),
  };
  const dedupe = `followup:${lead.id}:${index}`;
  const whatsappFirst = step.channel === "whatsapp" && lead.contact.preferredContact !== "email";
  const tryWhatsapp = async () =>
    (await customerWhatsapp(db, {
      key,
      contact: { id: lead.contact.id, phone: lead.contact.phone, whatsapp: lead.contact.whatsapp },
      leadId: lead.id,
      vars,
      dedupe,
    })) !== null;
  const tryEmail = async () =>
    Boolean(lead.contact.email) &&
    (
      await sendTemplate(db, key, [lead.contact.email!], vars, vars.url!, {
        type: "followup",
        id: `${lead.id}:${index}`,
      })
    ).length > 0;
  if (whatsappFirst) {
    if (await tryWhatsapp()) return { channel: "whatsapp" };
    if (await tryEmail()) return { channel: "email" };
  } else {
    if (await tryEmail()) return { channel: "email" };
    if (await tryWhatsapp()) return { channel: "whatsapp" };
  }
  return {
    skipped: lead.contact.email
      ? "the email could not be queued"
      : "no email, and WhatsApp is off or has no approved template for this step",
  };
}

/** Every 15 minutes (once a day on hosts with a daily trigger): due steps and stop rules. */
export async function runFollowups(
  db: DbOrTx,
  now = new Date(),
): Promise<{ sent: number; skipped: number; stopped: number; waiting: number }> {
  const result = { sent: 0, skipped: 0, stopped: 0, waiting: 0 };
  const [{ followUps: settings }, general] = [
    await loadSettings("leads", db),
    await loadSettings("general", db),
  ];
  if (!settings.enabled || settings.steps.length === 0) return result;
  const rows = await db
    .select({
      id: leads.id,
      contactId: leads.contactId,
      createdAt: leads.createdAt,
      status: leads.status,
      stageName: leadStages.name,
      step: leads.followupStep,
      startedAt: leads.followupStartedAt,
      requirements: leads.requirements,
      propertyIds: leads.propertyIds,
      agentName: agents.name,
      contact: {
        id: contacts.id,
        name: contacts.name,
        email: contacts.email,
        phone: contacts.phone,
        whatsapp: contacts.whatsapp,
        preferredContact: contacts.preferredContact,
        marketingConsent: contacts.marketingConsent,
        optOutAt: contacts.followupsOptOutAt,
      },
    })
    .from(leads)
    .innerJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(leadStages, eq(leadStages.id, leads.stageId))
    .leftJoin(agents, eq(agents.id, leads.agentId))
    .where(
      and(
        eq(leads.agencyId, currentAgencyId()),
        isNull(leads.mergedIntoId),
        isNull(leads.followupStoppedAt),
        lt(leads.followupStep, settings.steps.length),
        or(eq(leads.status, "open"), sql`${leads.followupStartedAt} is not null`),
        or(isNull(leads.followupNextAt), sql`${leads.followupNextAt} <= ${now}`),
      ),
    )
    .orderBy(asc(leads.createdAt))
    .limit(BATCH);

  for (const lead of rows as Candidate[]) {
    const since = await quietSince(db, lead);
    const reason = stopReason(await factsFor(db, lead, settings, since));
    if (reason) {
      // A sequence that never started just does not start; a running one stops for good.
      if (lead.startedAt) {
        await db
          .update(leads)
          .set({ followupStoppedAt: now, followupStopReason: reason, followupNextAt: null })
          .where(eq(leads.id, lead.id));
        await timeline(db, lead.id, now, `Follow-ups stopped: ${reason}.`, {
          status: "stopped",
          reason,
        });
        result.stopped++;
      } else {
        // Look again tomorrow (consent may be given, a viewing cancelled), not every run.
        await db
          .update(leads)
          .set({ followupNextAt: new Date(now.getTime() + DAY) })
          .where(eq(leads.id, lead.id));
      }
      continue;
    }
    const due = stepDueAt(settings.steps, lead.step, since)!;
    const sendAt = outsideQuietHours(due > now ? due : now, general.timeZone);
    if (sendAt > now) {
      await db.update(leads).set({ followupNextAt: sendAt }).where(eq(leads.id, lead.id));
      result.waiting++;
      continue;
    }
    // Claim the step, so overlapping runs never send it twice.
    const next = stepDueAt(settings.steps, lead.step + 1, since);
    const [claimed] = await db
      .update(leads)
      .set({
        followupStep: lead.step + 1,
        followupStartedAt: lead.startedAt ?? now,
        followupNextAt: next ? outsideQuietHours(next, general.timeZone) : null,
      })
      .where(and(eq(leads.id, lead.id), eq(leads.followupStep, lead.step)))
      .returning({ id: leads.id });
    if (!claimed) continue;
    const step = settings.steps[lead.step]!;
    const sent = await sendStep(db, lead, step, lead.step, general.agencyName);
    if ("channel" in sent) {
      await timeline(db, lead.id, now, `Follow-up ${lead.step + 1} sent by ${sent.channel}.`, {
        status: "sent",
        step: lead.step + 1,
        channel: sent.channel,
        template: step.template,
      });
      result.sent++;
    } else {
      await timeline(db, lead.id, now, `Follow-up ${lead.step + 1} skipped: ${sent.skipped}.`, {
        status: "skipped",
        step: lead.step + 1,
        reason: sent.skipped,
      });
      result.skipped++;
    }
  }
  return result;
}
