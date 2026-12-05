import { describe, expect, it } from "vitest";
import {
  isStopWord,
  outsideQuietHours,
  stepDueAt,
  stopReason,
  type StopFacts,
} from "@/features/leads/followups";

const tz = "Asia/Dubai";
const facts: StopFacts = {
  status: "open",
  stageName: "Contacted",
  repliedSinceStart: false,
  personWroteSinceStart: false,
  viewingBooked: false,
  optedOut: false,
  consentMissing: false,
};

describe("follow-up sequences", () => {
  it("never send between 21:00 and 09:00 in the agency's time zone", () => {
    // 14:00 in Dubai: now.
    const day = new Date("2026-12-05T10:00:00Z");
    expect(outsideQuietHours(day, tz)).toEqual(day);
    // 22:30 in Dubai: 09:00 the next morning.
    expect(outsideQuietHours(new Date("2026-12-05T18:30:00Z"), tz)).toEqual(
      new Date("2026-12-06T05:00:00Z"),
    );
    // 06:15 in Dubai: 09:00 the same morning.
    expect(outsideQuietHours(new Date("2026-12-05T02:15:00Z"), tz)).toEqual(
      new Date("2026-12-05T05:00:00Z"),
    );
    // 21:00 sharp is quiet, 09:00 sharp is not.
    expect(outsideQuietHours(new Date("2026-12-05T17:00:00Z"), tz)).toEqual(
      new Date("2026-12-06T05:00:00Z"),
    );
    expect(outsideQuietHours(new Date("2026-12-05T05:00:00Z"), tz)).toEqual(
      new Date("2026-12-05T05:00:00Z"),
    );
  });

  it("stop for every reason in the rules, and only then", () => {
    expect(stopReason(facts)).toBeNull();
    expect(stopReason({ ...facts, repliedSinceStart: true })).toBe("replied");
    expect(stopReason({ ...facts, personWroteSinceStart: true })).toBe("a person wrote");
    expect(stopReason({ ...facts, stageName: "Viewing" })).toBe("stage Viewing");
    expect(stopReason({ ...facts, stageName: "Offer made" })).toBe("stage Offer made");
    expect(stopReason({ ...facts, status: "won" })).toBe("won");
    expect(stopReason({ ...facts, status: "lost" })).toBe("lost");
    expect(stopReason({ ...facts, viewingBooked: true })).toBe("viewing booked");
    expect(stopReason({ ...facts, optedOut: true })).toBe("opted out");
    expect(stopReason({ ...facts, consentMissing: true })).toBe("no marketing consent");
  });

  it("count each step's days from the lead's last message", () => {
    const steps = [
      { afterDays: 1, channel: "whatsapp" as const, template: "followup.check_in" as const },
      { afterDays: 3, channel: "whatsapp" as const, template: "followup.homes" as const },
    ];
    const quiet = new Date("2026-12-01T10:00:00Z");
    expect(stepDueAt(steps, 0, quiet)).toEqual(new Date("2026-12-02T10:00:00Z"));
    expect(stepDueAt(steps, 1, quiet)).toEqual(new Date("2026-12-04T10:00:00Z"));
    expect(stepDueAt(steps, 2, quiet)).toBeNull();
  });

  it("know STOP in the visitors' languages", () => {
    for (const word of ["STOP", "stop.", " Unsubscribe ", "توقف", "стоп", "بند"])
      expect(isStopWord(word), word).toBe(true);
    for (const text of ["don't stop sending", "stop by on Monday?", "yes"])
      expect(isStopWord(text), text).toBe(false);
  });
});
