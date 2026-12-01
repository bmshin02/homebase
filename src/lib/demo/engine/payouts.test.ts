import { describe, expect, it } from "vitest";
import type { Booking, BookingStatus, Incident, PayoutMilestone, PriceBreakdown } from "../types";
import { canReleasePayout, createPayouts, hostEarnings, releasePayout } from "./payouts";

const NOW = "2027-07-20T17:00:00.000Z";

function price(hostPayout: number): PriceBreakdown {
  const storage = hostPayout;
  const commission = Math.round(storage * 0.12);
  return { months: 2, storage, moving: 0, commission, total: storage + commission, hostPayout };
}

/** A complete Booking fixture; payouts default to the held 40/60 pair for hostPayout. */
function makeBooking(overrides: Partial<Booking> = {}): Booking {
  const p = overrides.price ?? price(34000);
  return {
    id: "HB-102",
    listingId: "listing-1",
    studentId: "student-1",
    hostId: "host-1",
    startDate: "2027-06-15",
    endDate: "2027-08-15",
    needs: {
      boxes: { small: 2, medium: 4, large: 1 },
      largeItems: { suitcase: 1 },
      startDate: "2027-06-15",
      endDate: "2027-08-15",
      movingMethod: "self_dropoff",
    },
    estimate: {
      itemsCuFt: 20,
      requiredCuFt: 24,
      boxEquivalents: 8,
      sizeCategory: "small_closet",
      days: 61,
      months: 2.03,
    },
    price: p,
    status: "paid",
    requestedAt: "2027-06-01T17:00:00.000Z",
    respondBy: "2027-06-02T11:00:00.000Z",
    midpointAt: "2027-07-15T12:00:00.000Z",
    checkInDueAt: "2027-07-17T12:00:00.000Z",
    boxes: [],
    payouts: createPayouts(p),
    timeline: [
      { id: "HB-102-ev-1", type: "request", at: "2027-06-01T17:00:00.000Z", actor: "student" },
      { id: "HB-102-ev-2", type: "accept", at: "2027-06-01T20:00:00.000Z", actor: "homeowner" },
    ],
    ...overrides,
  };
}

function incident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "inc-1",
    bookingId: "HB-102",
    type: "missing_box",
    status: "open",
    openedAt: "2027-08-15T17:00:00.000Z",
    description: "Box HB-102-03 not found at return scan",
    ...overrides,
  };
}

const ALL_STATUSES: BookingStatus[] = [
  "requested",
  "accepted",
  "declined",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
  "cancelled",
];

describe("createPayouts", () => {
  it("splits the sample $340 host payout into $136 and $204, both held", () => {
    expect(createPayouts(price(34000))).toEqual([
      { milestone: "midpoint", pct: 40, amount: 13600, status: "held" },
      { milestone: "final", pct: 60, amount: 20400, status: "held" },
    ]);
  });

  it("never loses a cent to rounding", () => {
    for (const hostPayout of [33333, 1, 3, 7, 99, 101, 12345, 99999, 100001, 123457]) {
      const [midpoint, final] = createPayouts(price(hostPayout));
      expect(midpoint.amount + final.amount).toBe(hostPayout);
      expect(Number.isInteger(midpoint.amount)).toBe(true);
      expect(Number.isInteger(final.amount)).toBe(true);
      expect(Math.abs(midpoint.amount - hostPayout * 0.4)).toBeLessThanOrEqual(0.5);
    }
  });

  it("puts the remainder on the final payout", () => {
    const [midpoint, final] = createPayouts(price(33333));
    expect(midpoint.amount).toBe(13333);
    expect(final.amount).toBe(20000);
  });

  it("handles a zero payout", () => {
    const payouts = createPayouts(price(0));
    expect(payouts.map((p) => p.amount)).toEqual([0, 0]);
  });
});

describe("canReleasePayout", () => {
  const expected: Record<PayoutMilestone, BookingStatus[]> = {
    midpoint: ["midpoint_checked", "retrieved", "completed"],
    final: ["completed"],
  };

  for (const milestone of ["midpoint", "final"] as const) {
    for (const status of ALL_STATUSES) {
      const allowed = expected[milestone].includes(status);
      it(`${milestone} is ${allowed ? "allowed" : "blocked"} when ${status}`, () => {
        expect(canReleasePayout(makeBooking({ status }), milestone, [])).toBe(allowed);
      });
    }
  }

  it("is false when the booking has no payouts yet", () => {
    const booking = makeBooking({ status: "completed", payouts: [] });
    expect(canReleasePayout(booking, "midpoint", [])).toBe(false);
    expect(canReleasePayout(booking, "final", [])).toBe(false);
  });

  it("is false for an already released payout", () => {
    const booking = makeBooking({ status: "completed" });
    const released = releasePayout(booking, "midpoint", NOW, []);
    expect(canReleasePayout(released, "midpoint", [])).toBe(false);
    expect(canReleasePayout(released, "final", [])).toBe(true);
  });

  it("blocks the final payout while an incident on this booking is open", () => {
    const booking = makeBooking({ status: "completed" });
    expect(canReleasePayout(booking, "final", [incident()])).toBe(false);
  });

  it("allows the final payout once the incident is resolved", () => {
    const booking = makeBooking({ status: "completed" });
    const resolved = incident({ status: "resolved", resolvedAt: NOW, resolution: "Box found" });
    expect(canReleasePayout(booking, "final", [resolved])).toBe(true);
  });

  it("ignores open incidents on other bookings", () => {
    const booking = makeBooking({ status: "completed" });
    expect(canReleasePayout(booking, "final", [incident({ bookingId: "HB-999" })])).toBe(true);
  });

  it("does not let an open incident block the midpoint payout", () => {
    const booking = makeBooking({ status: "midpoint_checked" });
    expect(canReleasePayout(booking, "midpoint", [incident()])).toBe(true);
  });
});

describe("releasePayout", () => {
  it("releases the midpoint payout without mutating the input", () => {
    const booking = makeBooking({ status: "midpoint_checked" });
    const snapshot = structuredClone(booking);

    const next = releasePayout(booking, "midpoint", NOW, []);

    expect(booking).toEqual(snapshot);
    expect(next).not.toBe(booking);
    expect(next.payouts[0]).toEqual({
      milestone: "midpoint",
      pct: 40,
      amount: 13600,
      status: "released",
      releasedAt: NOW,
    });
    expect(next.payouts[1]).toEqual(booking.payouts[1]);
    expect(next.timeline).toHaveLength(3);
    expect(next.timeline[2]).toEqual({
      id: "HB-102-ev-3",
      type: "payout_released",
      at: NOW,
      actor: "system",
      note: "40% payout released ($136)",
    });
  });

  it("releases the final payout after completion", () => {
    const booking = makeBooking({ status: "completed" });
    const afterMidpoint = releasePayout(booking, "midpoint", "2027-07-16T17:00:00.000Z", []);
    const afterFinal = releasePayout(afterMidpoint, "final", NOW, []);

    expect(afterFinal.payouts.map((p) => p.status)).toEqual(["released", "released"]);
    expect(afterFinal.payouts[1].releasedAt).toBe(NOW);
    expect(afterFinal.timeline.at(-1)).toMatchObject({
      id: "HB-102-ev-4",
      type: "payout_released",
      note: "60% payout released ($204)",
    });
  });

  it("throws when the release is not allowed", () => {
    expect(() => releasePayout(makeBooking({ status: "moved_in" }), "midpoint", NOW, [])).toThrow();
    expect(() => releasePayout(makeBooking({ status: "retrieved" }), "final", NOW, [])).toThrow();
    expect(() => releasePayout(makeBooking({ status: "completed" }), "final", NOW, [incident()])).toThrow();
    expect(() => releasePayout(makeBooking({ status: "cancelled" }), "midpoint", NOW, [])).toThrow();
    expect(() => releasePayout(makeBooking({ status: "completed", payouts: [] }), "midpoint", NOW, [])).toThrow();
  });

  it("throws when the payout was already released", () => {
    const released = releasePayout(makeBooking({ status: "midpoint_checked" }), "midpoint", NOW, []);
    expect(() => releasePayout(released, "midpoint", NOW, [])).toThrow();
  });
});

describe("hostEarnings", () => {
  it("is zero with no bookings", () => {
    expect(hostEarnings([])).toEqual({ total: 0, paid: 0, pending: 0 });
  });

  it("matches the blueprint example: $340 total, $136 paid, $204 pending", () => {
    const booking = releasePayout(makeBooking({ status: "midpoint_checked" }), "midpoint", NOW, []);
    expect(hostEarnings([booking])).toEqual({ total: 34000, paid: 13600, pending: 20400 });
  });

  it("counts only paid-or-later, non-cancelled bookings", () => {
    const requested = makeBooking({ id: "HB-101", status: "requested", price: price(50000), payouts: [] });
    const cancelled = makeBooking({ id: "HB-103", status: "cancelled", price: price(20000) });
    const midway = releasePayout(makeBooking({ id: "HB-104", status: "midpoint_checked" }), "midpoint", NOW, []);
    const done = releasePayout(
      releasePayout(makeBooking({ id: "HB-105", status: "completed", price: price(33333) }), "midpoint", NOW, []),
      "final",
      NOW,
      [],
    );

    expect(hostEarnings([requested, cancelled, midway, done])).toEqual({
      total: 34000 + 33333,
      paid: 13600 + 33333,
      pending: 20400,
    });
  });

  it("excludes declined, accepted and signed bookings", () => {
    const bookings = (["accepted", "signed", "declined"] as const).map((status, i) =>
      makeBooking({ id: `HB-20${i}`, status, payouts: [] }),
    );
    expect(hostEarnings(bookings)).toEqual({ total: 0, paid: 0, pending: 0 });
  });

  it("counts a paid booking with both payouts held as pending", () => {
    expect(hostEarnings([makeBooking({ status: "paid" })])).toEqual({ total: 34000, paid: 0, pending: 34000 });
  });
});
