import { describe, expect, it } from "vitest";
import {
  describeDays,
  freeSlots,
  isFreeSlot,
  zonedDate,
  zonedTime,
  type SlotRules,
} from "@/features/viewings/slots";

const dubai: SlotRules = {
  timeZone: "Asia/Dubai",
  workingHours: { wed: [["09:00", "12:00"]], thu: [["10:00", "11:00"]] },
  lengthMin: 30,
  bufferMin: 15,
  minNoticeHours: 4,
  bookingWindowDays: 1,
  holidays: [],
  overrides: [],
};
// Wednesday 21 October 2026, 04:00 in Dubai.
const now = new Date("2026-10-21T00:00:00Z");
const local = (slots: Array<{ start: Date }>, tz = "Asia/Dubai") =>
  slots.map((s) =>
    s.start.toLocaleString("en-GB", {
      timeZone: tz,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
  );

describe("viewing slots (09 §5)", () => {
  it("working hours in the agency's time zone, after the minimum notice", () => {
    // 4 hours' notice from 04:00: the first slot is 08:00 at the earliest, so 09:00.
    expect(local(freeSlots(dubai, [], now))).toEqual([
      "Wed 09:00",
      "Wed 09:30",
      "Wed 10:00",
      "Wed 10:30",
      "Wed 11:00",
      "Wed 11:30",
      "Thu 10:00",
      "Thu 10:30",
    ]);
    // Late in the morning only what is still 4 hours away is left.
    expect(local(freeSlots(dubai, [], new Date("2026-10-21T03:20:00Z")))).toEqual([
      "Wed 11:30",
      "Thu 10:00",
      "Thu 10:30",
    ]);
  });

  it("existing viewings and calendar busy times block their slot and the buffer around it", () => {
    // A viewing 10:00-10:30 Dubai (06:00-06:30 UTC) with 15 minutes either side.
    const busy = [
      { start: new Date("2026-10-21T06:00:00Z"), end: new Date("2026-10-21T06:30:00Z") },
    ];
    expect(local(freeSlots(dubai, busy, now)).filter((s) => s.startsWith("Wed"))).toEqual([
      "Wed 09:00",
      "Wed 11:00",
      "Wed 11:30",
    ]);
    expect(isFreeSlot(dubai, busy, now, new Date("2026-10-21T05:30:00Z"))).toBe(false);
    expect(isFreeSlot(dubai, busy, now, new Date("2026-10-21T07:00:00Z"))).toBe(true);
  });

  it("holidays, days off and other hours for one day", () => {
    expect(local(freeSlots({ ...dubai, holidays: ["2026-10-21"] }, [], now))).toEqual([
      "Thu 10:00",
      "Thu 10:30",
    ]);
    expect(
      local(
        freeSlots(
          {
            ...dubai,
            overrides: [
              { date: "2026-10-21", blocked: false, hours: [{ from: "15:00", to: "16:00" }] },
              { date: "2026-10-22", blocked: true },
            ],
          },
          [],
          now,
        ),
      ),
    ).toEqual(["Wed 15:00", "Wed 15:30"]);
  });

  it("daylight saving: London on the Sunday the clocks go back", () => {
    const london: SlotRules = {
      ...dubai,
      timeZone: "Europe/London",
      workingHours: { sat: [["09:00", "10:00"]], sun: [["09:00", "10:00"]] },
      minNoticeHours: 0,
      bookingWindowDays: 2,
    };
    const slots = freeSlots(london, [], new Date("2026-10-24T00:00:00Z"));
    // 09:00 on Saturday is BST (08:00 UTC); on Sunday it is GMT (09:00 UTC).
    expect(slots.map((s) => s.start.toISOString())).toEqual([
      "2026-10-24T08:00:00.000Z",
      "2026-10-24T08:30:00.000Z",
      "2026-10-25T09:00:00.000Z",
      "2026-10-25T09:30:00.000Z",
    ]);
    expect(local(slots, "Europe/London")).toEqual([
      "Sat 09:00",
      "Sat 09:30",
      "Sun 09:00",
      "Sun 09:30",
    ]);
  });

  it("time zone helpers", () => {
    expect(zonedTime("2026-10-21", 9 * 60, "Asia/Dubai").toISOString()).toBe(
      "2026-10-21T05:00:00.000Z",
    );
    // A time skipped when clocks go forward moves on with them (London, 29 March 2026).
    expect(zonedTime("2026-03-29", 90, "Europe/London").toISOString()).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    expect(zonedDate(new Date("2026-10-21T21:30:00Z"), "Asia/Dubai")).toBe("2026-10-22");
  });
});

describe("each day's reason when it has no free time", () => {
  // The default agency week: Mon-Fri 09:00-18:00, Sat 10:00-16:00, Sunday closed.
  const week: SlotRules = {
    timeZone: "Asia/Dubai",
    workingHours: {
      mon: [["09:00", "18:00"]],
      tue: [["09:00", "18:00"]],
      wed: [["09:00", "18:00"]],
      thu: [["09:00", "18:00"]],
      fri: [["09:00", "18:00"]],
      sat: [["10:00", "16:00"]],
      sun: [],
    },
    lengthMin: 30,
    bufferMin: 15,
    minNoticeHours: 4,
    bookingWindowDays: 30,
    holidays: ["2026-12-08"],
    overrides: [],
  };

  it("a Saturday afternoon request: Saturday over, Sunday closed, Monday open", () => {
    // Saturday 5 Dec 2026, 16:24 in Dubai (the live chat test that offered Monday).
    const at = new Date("2026-12-05T12:24:00Z");
    const days = describeDays(week, [], at, "2026-12-05", "2026-12-08");
    expect(days.map((d) => [d.date, d.weekday, d.status])).toEqual([
      ["2026-12-05", "sat", "too_soon"],
      ["2026-12-06", "sun", "closed"],
      ["2026-12-07", "mon", "open"],
      ["2026-12-08", "tue", "holiday"],
    ]);
    expect(local(days[2]!.free).slice(0, 2)).toEqual(["Mon 09:00", "Mon 09:30"]);
  });

  it("uses the agency's date, not the server's (UTC Friday night is Saturday in Dubai)", () => {
    // Friday 4 Dec 2026, 21:30 UTC = Saturday 01:30 in Dubai.
    const at = new Date("2026-12-04T21:30:00Z");
    expect(zonedDate(at, "Asia/Dubai")).toBe("2026-12-05");
    const [saturday] = describeDays(week, [], at, "2026-12-05", "2026-12-05");
    expect(saturday!.status).toBe("open");
    expect(local(saturday!.free)[0]).toBe("Sat 10:00");
    expect(local(saturday!.free).at(-1)).toBe("Sat 15:30");
  });

  it("tells fully booked apart from closed, and days past the window", () => {
    const at = new Date("2026-12-04T21:30:00Z");
    const allDay = [
      { start: new Date("2026-12-05T06:00:00Z"), end: new Date("2026-12-05T12:00:00Z") },
    ];
    const short = { ...week, bookingWindowDays: 2 };
    const days = describeDays(short, allDay, at, "2026-12-05", "2026-12-08");
    expect(days.map((d) => d.status)).toEqual(["booked", "closed", "open", "too_far"]);
  });
});
