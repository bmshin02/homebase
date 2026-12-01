import { describe, expect, it } from "vitest";
import { createSeedState } from "../seed";
import type { Booking } from "../types";
import { addHours } from "./dates";
import { formatCountdown, formatDemoDate, isOverdue, nextScheduledStep, overdueReminders } from "./time";

const NOW = "2027-06-15T17:00:00.000Z";

describe("formatCountdown", () => {
  it("uses minutes under an hour", () => {
    expect(formatCountdown(NOW, addHours(NOW, 0.75))).toBe("Due in 45 minutes");
    expect(formatCountdown(NOW, addHours(NOW, 1 / 60))).toBe("Due in 1 minute");
  });

  it("uses hours under 48 hours, rounded down", () => {
    expect(formatCountdown(NOW, addHours(NOW, 32))).toBe("Due in 32 hours");
    expect(formatCountdown(NOW, addHours(NOW, 1))).toBe("Due in 1 hour");
    expect(formatCountdown(NOW, addHours(NOW, 47.9))).toBe("Due in 47 hours");
  });

  it("uses days from 48 hours", () => {
    expect(formatCountdown(NOW, addHours(NOW, 48))).toBe("Due in 2 days");
    expect(formatCountdown(NOW, addHours(NOW, 72 + 5))).toBe("Due in 3 days");
  });

  it("says overdue once the deadline has passed", () => {
    expect(formatCountdown(NOW, addHours(NOW, -2))).toBe("Overdue by 2 hours");
    expect(formatCountdown(NOW, addHours(NOW, -0.5))).toBe("Overdue by 30 minutes");
    expect(formatCountdown(NOW, addHours(NOW, -24 * 5))).toBe("Overdue by 5 days");
  });

  it("says due now at the deadline", () => {
    expect(formatCountdown(NOW, NOW)).toBe("Due now");
  });
});

describe("isOverdue", () => {
  it("is true only after the deadline", () => {
    expect(isOverdue(NOW, addHours(NOW, -1))).toBe(true);
    expect(isOverdue(NOW, NOW)).toBe(false);
    expect(isOverdue(NOW, addHours(NOW, 1))).toBe(false);
  });
});

describe("formatDemoDate", () => {
  it("formats in UTC, with the year on request", () => {
    expect(formatDemoDate("2027-06-15T17:00:00.000Z")).toBe("Jun 15");
    expect(formatDemoDate("2027-06-15T23:59:00.000Z")).toBe("Jun 15");
    expect(formatDemoDate("2027-06-15T17:00:00.000Z", { withYear: true })).toBe("Jun 15, 2027");
    expect(formatDemoDate("2027-09-01")).toBe("Sep 1");
  });
});

const hb101 = (): Booking => createSeedState().bookings.find((b) => b.id === "HB-101")!;

describe("nextScheduledStep", () => {
  it("retrieves a checked-in booking at its scheduled retrieval", () => {
    const b = hb101();
    expect(nextScheduledStep(b, addHours(b.retrievalAt!, -1))).toBeNull();
    expect(nextScheduledStep(b, b.retrievalAt!)).toEqual({ event: { type: "retrieve" }, at: b.retrievalAt });
  });

  it("checks in at the midpoint and releases the 40%", () => {
    const b: Booking = { ...hb101(), status: "moved_in" };
    expect(nextScheduledStep(b, addHours(b.midpointAt, 100))).toEqual({
      event: { type: "check_in" },
      at: b.midpointAt,
      release: "midpoint",
    });
  });

  it("closes the dispute window at its end and releases the 60%", () => {
    const endsAt = "2027-06-12T18:00:00.000Z";
    const b: Booking = { ...hb101(), status: "retrieved", disputeWindowEndsAt: endsAt };
    expect(nextScheduledStep(b, addHours(endsAt, -1))).toBeNull();
    expect(nextScheduledStep(b, "2027-07-01T00:00:00.000Z")).toEqual({
      event: { type: "close_dispute_window" },
      at: endsAt,
      release: "final",
    });
  });

  it("never moves bookings that need a person", () => {
    for (const status of ["requested", "accepted", "signed", "paid", "completed", "cancelled"] as const) {
      expect(nextScheduledStep({ ...hb101(), status }, "2030-01-01T00:00:00.000Z")).toBeNull();
    }
    expect(nextScheduledStep({ ...hb101(), retrievalAt: undefined }, "2030-01-01T00:00:00.000Z")).toBeNull();
  });
});

describe("overdueReminders", () => {
  it("reminds the host of a request left unanswered", () => {
    const b: Booking = { ...hb101(), id: "HB-102", status: "requested" };
    expect(overdueReminders(b, b.respondBy)).toEqual([]);
    expect(overdueReminders(b, addHours(b.respondBy, 1))).toEqual([
      expect.objectContaining({ role: "homeowner", title: "Response overdue: HB-102", at: b.respondBy }),
    ]);
  });

  it("reminds the host of a missed midpoint check-in", () => {
    const b: Booking = { ...hb101(), id: "HB-102", status: "moved_in" };
    expect(overdueReminders(b, b.checkInDueAt)).toEqual([]);
    expect(overdueReminders(b, addHours(b.checkInDueAt, 1))).toEqual([
      expect.objectContaining({ role: "homeowner", title: "Midpoint check-in overdue: HB-102", at: b.checkInDueAt }),
    ]);
  });

  it("is quiet once the deadline was met", () => {
    expect(overdueReminders(hb101(), "2030-01-01T00:00:00.000Z")).toEqual([]);
  });
});
