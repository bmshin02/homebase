import { describe, expect, it } from "vitest";
import type { Booking, BookingStatus, Incident, PayoutMilestone, PriceBreakdown } from "../types";
import {
  canReleasePayout,
  cancellationStage,
  createPayouts,
  hostEarnings,
  releasePayout,
  settleCancellation,
} from "./payouts";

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

  it("does not let an open missing-box incident block the midpoint payout", () => {
    const booking = makeBooking({ status: "midpoint_checked" });
    expect(canReleasePayout(booking, "midpoint", [incident()])).toBe(true);
  });

  it("holds the midpoint payout while an overdue check-in is open on this booking", () => {
    const booking = makeBooking({ status: "midpoint_checked" });
    const overdue = incident({ type: "overdue_checkin" });
    expect(canReleasePayout(booking, "midpoint", [overdue])).toBe(false);
    expect(canReleasePayout(booking, "midpoint", [{ ...overdue, status: "resolved" }])).toBe(true);
    expect(canReleasePayout(booking, "midpoint", [{ ...overdue, bookingId: "HB-999" }])).toBe(true);
  });

  it("never releases a cancelled payout", () => {
    const booking = makeBooking({
      status: "completed",
      payouts: createPayouts(price(34000)).map((p) => ({ ...p, status: "cancelled" as const })),
    });
    expect(canReleasePayout(booking, "midpoint", [])).toBe(false);
    expect(canReleasePayout(booking, "final", [])).toBe(false);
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

  it("counts what the host kept from a cancelled booking, and never its cancelled payouts", () => {
    const moved = makeBooking({ status: "moved_in" });
    const kept = { ...moved, status: "cancelled" as const, payouts: settleCancellation(moved, "2027-07-01T17:00:00.000Z").payouts };
    const refundedInFull = makeBooking({
      id: "HB-103",
      status: "cancelled",
      payouts: settleCancellation(makeBooking({ status: "paid" }), NOW).payouts,
    });
    expect(hostEarnings([kept])).toEqual({ total: 8918, paid: 8918, pending: 0 });
    expect(hostEarnings([refundedInFull])).toEqual({ total: 0, paid: 0, pending: 0 });
  });
});

describe("settleCancellation", () => {
  // Fixture: $340 storage, $40.80 commission, $380.80 total, Jun 15 – Aug 15 (61 days), self drop-off.
  const JUL_1 = "2027-07-01T17:00:00.000Z"; // 16 days used, 45 left
  const AUG_1 = "2027-08-01T17:00:00.000Z"; // 47 days used, 14 left

  function sums(booking: Booking, now: string) {
    const s = settleCancellation(booking, now);
    expect(s.refund + s.hostKeeps + s.platformKeeps).toBe(booking.price.total);
    return s;
  }

  it("maps statuses to refund stages", () => {
    const stages = ALL_STATUSES.map((status) => cancellationStage(makeBooking({ status })));
    expect(stages).toEqual([
      "before_payment",
      "before_payment",
      null,
      "before_payment",
      "before_move_in",
      "in_storage",
      "after_check_in",
      null,
      null,
      null,
    ]);
  });

  it("throws for bookings that can't be cancelled", () => {
    for (const status of ["declined", "retrieved", "completed", "cancelled"] as const) {
      expect(() => settleCancellation(makeBooking({ status }), NOW)).toThrow();
    }
  });

  it("before payment: nothing moves", () => {
    const s = settleCancellation(makeBooking({ status: "signed", payouts: [] }), NOW);
    expect(s).toMatchObject({ stage: "before_payment", refund: 0, hostKeeps: 0, platformKeeps: 0, payouts: [] });
  });

  it("paid, before move-in: full refund including commission, both payouts cancelled", () => {
    const s = sums(makeBooking({ status: "paid" }), NOW);
    expect(s).toMatchObject({ stage: "before_move_in", refund: 38080, hostKeeps: 0, platformKeeps: 0 });
    expect(s.payouts.map((p) => p.status)).toEqual(["cancelled", "cancelled"]);
    expect(s.summary).toMatch(/Full refund of \$380\.80/);
  });

  it("in storage: host paid for days used, student gets unused storage and its commission", () => {
    const s = sums(makeBooking({ status: "moved_in" }), JUL_1);
    // unused storage 34000 × 45/61 = 25082, unused commission 4080 × 45/61 = 3010
    expect(s).toMatchObject({ stage: "in_storage", usedDays: 16, totalDays: 61, hostKeeps: 8918, platformKeeps: 1070, refund: 28092 });
    expect(s.payouts).toEqual([
      { milestone: "midpoint", pct: 40, amount: 8918, status: "released", releasedAt: JUL_1 },
      { milestone: "final", pct: 60, amount: 20400, status: "cancelled" },
    ]);
  });

  it("in storage: the host's share is capped at the 40% midpoint payout until the check-in", () => {
    const s = sums(makeBooking({ status: "moved_in" }), AUG_1);
    expect(s).toMatchObject({ usedDays: 47, hostKeeps: 13600, platformKeeps: 3144, refund: 21336 });
    expect(s.payouts.map((p) => p.status)).toEqual(["released", "cancelled"]);
  });

  it("in storage on move-in day: nothing used, both payouts cancelled", () => {
    const s = sums(makeBooking({ status: "moved_in" }), "2027-06-15T17:00:00.000Z");
    expect(s).toMatchObject({ usedDays: 0, hostKeeps: 0, refund: 38080 });
    expect(s.payouts.map((p) => p.status)).toEqual(["cancelled", "cancelled"]);
  });

  it("after the check-in: the released 40% stays with the host, the 60% is cancelled", () => {
    const booking = releasePayout(makeBooking({ status: "midpoint_checked" }), "midpoint", "2027-07-16T17:00:00.000Z", []);
    const s = sums(booking, "2027-07-20T17:00:00.000Z");
    expect(s).toMatchObject({ stage: "after_check_in", usedDays: 35, hostKeeps: 13600, platformKeeps: 2341, refund: 22139 });
    expect(s.payouts[0]).toEqual(booking.payouts[0]);
    expect(s.payouts[1].status).toBe("cancelled");
  });

  it("after the check-in: a 40% still held (overdue check-in open) is released at cancellation", () => {
    const s = sums(makeBooking({ status: "midpoint_checked" }), "2027-07-20T17:00:00.000Z");
    expect(s.payouts[0]).toMatchObject({ status: "released", releasedAt: "2027-07-20T17:00:00.000Z", amount: 13600 });
  });

  it("refunds the return trip; the host keeps the drop-off leg they drove", () => {
    const p = { months: 2, storage: 34000, moving: 7000, commission: 4080, total: 45080, hostPayout: 41000 };
    const booking = makeBooking({
      status: "moved_in",
      price: p,
      payouts: createPayouts(p),
      needs: { ...makeBooking().needs, movingMethod: "host_pickup" },
    });
    const s = sums(booking, JUL_1);
    // host: 41000 − 25082 unused storage − 3500 return trip; student: 25082 + 3010 + 3500
    expect(s).toMatchObject({ hostKeeps: 12418, platformKeeps: 1070, refund: 31592 });
  });

  it("refunds the return trip; a drop-off already made by partner movers is spent", () => {
    const p = { months: 2, storage: 34000, moving: 12000, commission: 4080, total: 50080, hostPayout: 34000 };
    const booking = makeBooking({
      status: "moved_in",
      price: p,
      payouts: createPayouts(p),
      needs: { ...makeBooking().needs, movingMethod: "partner_movers" },
    });
    expect(sums(booking, JUL_1)).toMatchObject({ hostKeeps: 8918, platformKeeps: 1070 + 6000, refund: 34092 });
  });

  it("always adds up to the total and never refunds a negative amount", () => {
    for (let day = 0; day <= 70; day += 3) {
      const at = new Date(Date.UTC(2027, 5, 15 + day, 17)).toISOString();
      for (const status of ["moved_in", "midpoint_checked"] as const) {
        const s = sums(makeBooking({ status }), at);
        expect(s.refund).toBeGreaterThanOrEqual(0);
        expect(s.hostKeeps).toBeLessThanOrEqual(13600);
      }
    }
  });

  it("does not mutate the booking", () => {
    const booking = makeBooking({ status: "moved_in" });
    const snapshot = structuredClone(booking);
    settleCancellation(booking, JUL_1);
    expect(booking).toEqual(snapshot);
  });
});
