/**
 * 40/60 payouts and held payment (issue #11). Pure functions.
 *
 * The student's total is held when paid. Commission is HomeBase's. The host payout
 * (price.hostPayout) is released in two parts: PAYOUT_SPLIT.midpoint after the midpoint
 * check-in, PAYOUT_SPLIT.final after retrieval once the dispute window closes with no
 * open incident.
 */
import { PAYOUT_SPLIT } from "../config";
import type {
  Booking,
  BookingStatus,
  HostEarnings,
  Incident,
  ISODateTime,
  Payout,
  PayoutMilestone,
  PriceBreakdown,
} from "../types";
import { formatCents, roundCents } from "./money";

/** Statuses at or after the midpoint check-in. */
const MIDPOINT_RELEASABLE: ReadonlySet<BookingStatus> = new Set(["midpoint_checked", "retrieved", "completed"]);

/** Statuses where the student has paid and the booking is live or finished (not cancelled). */
const EARNING_STATUSES: ReadonlySet<BookingStatus> = new Set([
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
]);

/**
 * [midpoint 40%, final 60%] of price.hostPayout, both "held". The two amounts always sum
 * exactly to hostPayout (put any rounding remainder on the final payout).
 */
export function createPayouts(price: PriceBreakdown): Payout[] {
  const midpointAmount = roundCents(price.hostPayout * PAYOUT_SPLIT.midpoint);
  return [
    {
      milestone: "midpoint",
      pct: Math.round(PAYOUT_SPLIT.midpoint * 100),
      amount: midpointAmount,
      status: "held",
    },
    {
      milestone: "final",
      pct: Math.round(PAYOUT_SPLIT.final * 100),
      amount: price.hostPayout - midpointAmount,
      status: "held",
    },
  ];
}

/**
 * midpoint: booking status is midpoint_checked or later (retrieved, completed).
 * final: booking status is completed and there is no open incident for this booking.
 * Never for cancelled/declined bookings or an already released payout.
 */
export function canReleasePayout(booking: Booking, milestone: PayoutMilestone, incidents: Incident[]): boolean {
  if (booking.status === "cancelled" || booking.status === "declined") return false;
  const payout = booking.payouts.find((p) => p.milestone === milestone);
  if (!payout || payout.status === "released") return false;
  if (milestone === "midpoint") return MIDPOINT_RELEASABLE.has(booking.status);
  if (booking.status !== "completed") return false;
  return !incidents.some((i) => i.bookingId === booking.id && i.status === "open");
}

/** Returns a new booking with that payout released at `now`. Throws if not allowed. */
export function releasePayout(
  booking: Booking,
  milestone: PayoutMilestone,
  now: ISODateTime,
  incidents: Incident[],
): Booking {
  const payout = booking.payouts.find((p) => p.milestone === milestone);
  if (!payout || !canReleasePayout(booking, milestone, incidents)) {
    throw new Error(`Cannot release the ${milestone} payout for ${booking.id} (status ${booking.status})`);
  }
  return {
    ...booking,
    payouts: booking.payouts.map((p) =>
      p.milestone === milestone ? { ...p, status: "released", releasedAt: now } : p,
    ),
    timeline: [
      ...booking.timeline,
      {
        id: `${booking.id}-ev-${booking.timeline.length + 1}`,
        type: "payout_released",
        at: now,
        actor: "system",
        note: `${payout.pct}% payout released (${formatCents(payout.amount)})`,
      },
    ],
  };
}

/**
 * Totals across `bookings` (pass only one host's bookings): total = Σ hostPayout of paid-or-later,
 * non-cancelled bookings; paid = Σ released payouts; pending = total − paid.
 */
export function hostEarnings(bookings: Booking[]): HostEarnings {
  let total = 0;
  let paid = 0;
  for (const booking of bookings) {
    if (!EARNING_STATUSES.has(booking.status)) continue;
    total += booking.price.hostPayout;
    for (const p of booking.payouts) if (p.status === "released") paid += p.amount;
  }
  return { total, paid, pending: total - paid };
}
