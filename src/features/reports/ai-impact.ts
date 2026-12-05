import "server-only";
import { sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import type { WorkingHours } from "@/db/schema/people";
import { format } from "@/lib/i18n";
import { reports as t } from "@/lib/i18n/dictionaries/reports";
import { languageName } from "@/lib/i18n/language-name";
import { formatDuration } from "@/lib/units";
import { aiReportNumbers } from "./ai";
import { agency, num, within } from "./context";
import type { DateRange } from "./period";

/**
 * "What the AI did for you" (dashboard card and weekly email): from real data only. A number
 * that cannot be worked out yet is null, and the card says "not enough data yet".
 */
export type AiImpact = {
  /** The assistant has answered at least once (else there is nothing to show). */
  setUp: boolean;
  /** Leads that came in while the office was closed, and how many the assistant answered. */
  outsideHours: number;
  outsideHoursAnswered: number;
  /** Median seconds to the first reply: the assistant's, and the team's on the other leads. */
  aiMedianSeconds: number | null;
  teamMedianSeconds: number | null;
  viewingsBooked: number;
  handedOver: number;
  /** Languages of the visitors the assistant answered (codes, most used first). */
  languages: string[];
  /** Follow-up sequences (Settings -> Leads): null while none has ever started. */
  followedUp: number | null;
  reengaged: number | null;
  viewingsAfterFollowup: number | null;
};

const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** Is this instant inside the agency's working hours (agency time)? */
export function insideHours(at: Date, hours: WorkingHours, timeZone: string): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = days.find((d) => d === get("weekday").toLowerCase().slice(0, 3));
  if (!day) return false;
  const hhmm = `${get("hour")}:${get("minute")}`;
  return (hours[day] ?? []).some(([from, to]) => from <= hhmm && hhmm < to);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

export async function aiImpact(
  db: DbOrTx,
  range: DateRange,
  timeZone: string,
  hours: WorkingHours,
): Promise<AiImpact> {
  const numbers = await aiReportNumbers(db, range, timeZone);
  const res = await db.execute<{
    created_at: string;
    first_response_at: string | null;
    ai_at: string | null;
    language: string | null;
  }>(sql`
    select l.created_at, l.first_response_at, c.preferred_language as language,
      (select min(m.created_at) from messages m
        join conversations cv on cv.id = m.conversation_id
        where cv.lead_id = l.id and m.sender = 'ai') as ai_at
    from leads l join contacts c on c.id = l.contact_id
    where l.agency_id = ${agency()} and l.merged_into_id is null
      and ${within(sql`l.created_at`, range, timeZone)}`);
  let outsideHours = 0;
  let outsideHoursAnswered = 0;
  const ai: number[] = [];
  const team: number[] = [];
  const languages = new Map<string, number>();
  for (const row of res.rows) {
    const created = new Date(row.created_at);
    const aiAt = row.ai_at ? new Date(row.ai_at) : null;
    if (!insideHours(created, hours, timeZone)) {
      outsideHours++;
      if (aiAt) outsideHoursAnswered++;
    }
    if (aiAt) {
      ai.push(Math.max(0, (aiAt.getTime() - created.getTime()) / 1000));
      if (row.language) languages.set(row.language, (languages.get(row.language) ?? 0) + 1);
    } else if (row.first_response_at)
      team.push(
        Math.max(0, (new Date(row.first_response_at).getTime() - created.getTime()) / 1000),
      );
  }
  return {
    setUp: numbers.setUp,
    outsideHours,
    outsideHoursAnswered,
    aiMedianSeconds: median(ai),
    teamMedianSeconds: median(team),
    viewingsBooked: num(numbers.viewingsBooked),
    handedOver: num(numbers.handedOver),
    languages: [...languages.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code),
    ...(await followupNumbers(db, range, timeZone)),
  };
}

/** Leads followed up in the period, how many replied, and viewings booked after a follow-up. */
async function followupNumbers(db: DbOrTx, range: DateRange, timeZone: string) {
  const res = await db.execute<{
    ever: boolean;
    started: number;
    replied: number;
    viewings: number;
  }>(sql`
    select
      exists (select 1 from leads where agency_id = ${agency()} and followup_started_at is not null) as ever,
      (select count(*)::int from leads where agency_id = ${agency()}
        and followup_started_at is not null and ${within(sql`followup_started_at`, range, timeZone)}) as started,
      (select count(*)::int from leads where agency_id = ${agency()}
        and followup_stop_reason = 'replied' and ${within(sql`followup_stopped_at`, range, timeZone)}) as replied,
      (select count(distinct l.id)::int from leads l join viewings v on v.lead_id = l.id
        where l.agency_id = ${agency()} and l.followup_started_at is not null
          and v.created_at > l.followup_started_at
          and ${within(sql`v.created_at`, range, timeZone)}) as viewings`);
  const r = res.rows[0];
  if (!r?.ever) return { followedUp: null, reengaged: null, viewingsAfterFollowup: null };
  return {
    followedUp: num(r.started),
    reengaged: num(r.replied),
    viewingsAfterFollowup: num(r.viewings),
  };
}

/** The card's lines (dashboard and weekly email), "Not enough data yet" where a number is missing. */
export function aiImpactLines(impact: AiImpact): Array<{ label: string; value: string }> {
  const a = t.aiImpact;
  const count = (n: number | null) => (n === null ? a.notEnough : String(n));
  // The assistant answers in seconds: show them rather than rounding up to a minute.
  const time = (s: number | null) =>
    s === null ? a.notEnough : s < 60 ? `${Math.max(1, Math.round(s))} sec` : formatDuration(s);
  return [
    {
      label: a.outsideHours,
      value: impact.outsideHours
        ? format(a.outsideHoursValue, {
            answered: impact.outsideHoursAnswered,
            total: impact.outsideHours,
          })
        : a.notEnough,
    },
    { label: a.aiReply, value: time(impact.aiMedianSeconds) },
    { label: a.teamReply, value: time(impact.teamMedianSeconds) },
    { label: a.viewings, value: String(impact.viewingsBooked) },
    { label: a.handedOver, value: String(impact.handedOver) },
    {
      label: a.languages,
      value: impact.languages.length
        ? impact.languages.map((c) => languageName(c) ?? c).join(", ")
        : a.notEnough,
    },
    { label: a.followedUp, value: count(impact.followedUp) },
    { label: a.reengaged, value: count(impact.reengaged) },
    { label: a.viewingsAfterFollowup, value: count(impact.viewingsAfterFollowup) },
  ];
}
