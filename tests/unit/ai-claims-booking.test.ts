import { describe, expect, it } from "vitest";
import { claimsBooking, hoursText } from "@/features/ai/assistant/customer";

describe("an answer that says a viewing is booked", () => {
  it("is caught in the ways models say it", () => {
    for (const text of [
      "Great, your viewing is booked for Monday 7 Dec at 11:00.",
      "I've booked the 11:00 slot for you.",
      "You're all booked! See you on Saturday.",
      "The viewing has been confirmed for Monday.",
    ])
      expect(claimsBooking(text), text).toBe(true);
  });

  it("is not an offer or a question", () => {
    for (const text of [
      "Shall I book Monday at 11:00 for you?",
      "Monday 11:00 is free. Would that work?",
      "I can book it once you share your name and phone number.",
    ])
      expect(claimsBooking(text), text).toBe(false);
  });
});

describe("viewing hours in words", () => {
  it("groups days with the same hours", () => {
    expect(
      hoursText({
        mon: [["09:00", "18:00"]],
        tue: [["09:00", "18:00"]],
        wed: [["09:00", "18:00"]],
        thu: [["09:00", "18:00"]],
        fri: [["09:00", "18:00"]],
        sat: [["10:00", "16:00"]],
        sun: [],
      }),
    ).toBe("Mon-Fri 09:00-18:00, Sat 10:00-16:00, Sun closed");
  });
});
