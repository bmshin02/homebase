/**
 * 40/60 payouts and held payment (issue #11). Pure functions.
 *
 * The student's total is held when paid. HomeBase earns the student and homeowner fees. The host payout
 * (price.hostPayout) is released in two parts: PAYOUT_SPLIT.midpoint after the midpoint
 * check-in, PAYOUT_SPLIT.final after retrieval once the dispute window closes with no
 * open incident. An open overdue check-in also holds the midpoint payout (#26).
 *
 * Cancellations (#26): `settleCancellation` works out the refund and what the host keeps;
 * the policy is described next to its settings in config.ts.
 */
import {
  CANCEL_HOST_SHARE_CAP,
  CANCEL_REFUND_RETURN_TRIP,
  CANCEL_REFUND_UNUSED_COMMISSION,
  PAYOUT_SPLIT,
} from "../config";
import type {
  Booking,
  BookingStatus,
  Cents,
  HostEarnings,
  Incident,
  ISODateTime,
  Payout,
  PayoutMilestone,
  PriceBreakdown,
} from "../types";
import { daysBetween, toISODate } from "./dates";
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
 * midpoint: booking status is midpoint_checked or later (retrieved, completed), and no open
 * overdue check-in incident for this booking.
 * final: booking status is completed and there is no open incident for this booking.
 * Never for cancelled/declined bookings or an already released or cancelled payout.
 */
export function canReleasePayout(booking: Booking, milestone: PayoutMilestone, incidents: Incident[]): boolean {
  if (booking.status === "cancelled" || booking.status === "declined") return false;
  const payout = booking.payouts.find((p) => p.milestone === milestone);
  if (!payout || payout.status !== "held") return false;
  const open = incidents.filter((i) => i.bookingId === booking.id && i.status === "open");
  if (milestone === "midpoint") {
    return MIDPOINT_RELEASABLE.has(booking.status) && !open.some((i) => i.type === "overdue_checkin");
  }
  if (booking.status !== "completed") return false;
  return open.length === 0;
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
 * Totals across `bookings` (pass only one host's bookings):
 * - total = Σ hostPayout of paid-or-later, non-cancelled bookings, plus what the host kept
 *   from cancelled bookings (their released payouts). Cancelled payouts never count.
 * - paid = Σ released payouts; pending = total − paid.
 */
export function hostEarnings(bookings: Booking[]): HostEarnings {
  let total = 0;
  let paid = 0;
  for (const booking of bookings) {
    const released = booking.payouts.reduce((sum, p) => sum + (p.status === "released" ? p.amount : 0), 0);
    if (EARNING_STATUSES.has(booking.status)) total += booking.price.hostPayout;
    else if (booking.status === "cancelled") total += released;
    else continue;
    paid += released;
  }
  return { total, paid, pending: total - paid };
}

// ---------- cancellations (#26) ----------

/** Where the booking was when it was cancelled; decides the refund rule. */
export type CancellationStage = "before_payment" | "before_move_in" | "in_storage" | "after_check_in";

export interface CancellationSettlement {
  stage: CancellationStage;
  /** Back to the student. */
  refund: Cents;
  /** Paid to the host (released payouts). */
  hostKeeps: Cents;
  /** Kept by HomeBase: platform fees on days used, plus a drop-off trip movers already made. */
  platformKeeps: Cents;
  /** Storage days used and booked (0 used before move-in). */
  usedDays: number;
  totalDays: number;
  /** The booking's payouts after the cancellation. */
  payouts: Payout[];
  /** One plain sentence explaining the refund, for Refund.reason. */
  summary: string;
}

const CANCEL_STAGE: Partial<Record<BookingStatus, CancellationStage>> = {
  requested: "before_payment",
  accepted: "before_payment",
  signed: "before_payment",
  paid: "before_move_in",
  moved_in: "in_storage",
  midpoint_checked: "after_check_in",
};

/** The refund stage for a booking, or null when it can't be cancelled (declined, retrieved, …). */
export function cancellationStage(booking: Booking): CancellationStage | null {
  return CANCEL_STAGE[booking.status] ?? null;
}

/**
 * Money for cancelling `booking` at `now`; call it before the booking moves to "cancelled".
 * Once paid, refund + hostKeeps + platformKeeps always equals price.total. Throws if the
 * booking can't be cancelled. The policy in words is next to its settings in config.ts.
 *
 * After move-in, days used = calendar days from startDate to now (clamped to the booking).
 * Before the check-in the host earns hostPayout minus the unused storage share (and minus
 * the return trip when they do the driving), capped at CANCEL_HOST_SHARE_CAP of hostPayout,
 * paid as the midpoint payout. After the check-in they keep the midpoint payout as it is.
 * The final payout is always cancelled.
 */
export function settleCancellation(booking: Booking, now: ISODateTime): CancellationSettlement {
  const stage = cancellationStage(booking);
  if (!stage) throw new Error(`Cannot cancel a ${booking.status} booking`);
  const { price } = booking;
  const totalDays = Math.max(0, daysBetween(booking.startDate, booking.endDate));
  const cancel = (p: Payout): Payout => ({ ...p, status: "cancelled" });

  if (stage === "before_payment") {
    return {
      stage,
      refund: 0,
      hostKeeps: 0,
      platformKeeps: 0,
      usedDays: 0,
      totalDays,
      payouts: booking.payouts,
      summary: "Cancelled before payment, so nothing was charged.",
    };
  }

  if (stage === "before_move_in") {
    return {
      stage,
      refund: price.total,
      hostKeeps: 0,
      platformKeeps: 0,
      usedDays: 0,
      totalDays,
      payouts: booking.payouts.map(cancel),
      summary: `Full refund of ${formatCents(price.total)}, HomeBase fee included: cancelled before move-in.`,
    };
  }

  const remainingDays = Math.min(totalDays, Math.max(0, daysBetween(toISODate(now), booking.endDate)));
  const usedDays = totalDays - remainingDays;
  const unusedShare = totalDays > 0 ? remainingDays / totalDays : 0;
  const homeownerFee = price.homeownerFee ?? 0;
  const unusedHomeownerFee = roundCents(homeownerFee * unusedShare);
  const unusedNetStorage = roundCents(price.storage * unusedShare) - unusedHomeownerFee;
  const returnTrip = CANCEL_REFUND_RETURN_TRIP ? roundCents(price.moving / 2) : 0;
  const hostDrives = booking.needs.movingMethod === "host_pickup";
  const unusedCommission = CANCEL_REFUND_UNUSED_COMMISSION ? roundCents(price.commission * unusedShare) : 0;
  const platformKeeps = price.commission - unusedCommission + homeownerFee - unusedHomeownerFee
    + (hostDrives ? 0 : price.moving - returnTrip);

  let hostKeeps: Cents;
  let payouts: Payout[];
  if (stage === "in_storage") {
    const earned = Math.max(0, price.hostPayout - unusedNetStorage - (hostDrives ? returnTrip : 0));
    hostKeeps = Math.min(earned, roundCents(price.hostPayout * CANCEL_HOST_SHARE_CAP));
    payouts = booking.payouts.map((p) =>
      p.milestone === "midpoint" && hostKeeps > 0
        ? { ...p, amount: hostKeeps, status: "released", releasedAt: now }
        : cancel(p),
    );
  } else {
    hostKeeps = booking.payouts.find((p) => p.milestone === "midpoint")?.amount ?? 0;
    payouts = booking.payouts.map((p) => {
      if (p.milestone !== "midpoint") return cancel(p);
      return p.status === "released" ? p : { ...p, status: "released", releasedAt: now };
    });
  }

  const refund = price.total - hostKeeps - platformKeeps;
  let host: string;
  if (stage === "after_check_in") {
    host = `The host keeps the ${formatCents(hostKeeps)} midpoint payout from the check-in; the 60% final payout is cancelled.`;
  } else if (hostKeeps === 0) {
    host = "No storage days were used, so the host isn't paid and both payouts are cancelled.";
  } else {
    const cap = Math.round(CANCEL_HOST_SHARE_CAP * 100);
    host = `The host is paid ${formatCents(hostKeeps)} for the days used, up to ${cap}% of their payout; the 60% final payout is cancelled.`;
  }
  const summary = `Refund of ${formatCents(refund)} (${usedDays} of ${totalDays} days used). ${host}`;
  return { stage, refund, hostKeeps, platformKeeps, usedDays, totalDays, payouts, summary };
}
