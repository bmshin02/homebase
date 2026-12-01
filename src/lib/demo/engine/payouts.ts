/**
 * 40/60 payouts and held payment (issue #11). Pure functions.
 *
 * The student's total is held when paid. Commission is HomeBase's. The host payout
 * (price.hostPayout) is released in two parts: PAYOUT_SPLIT.midpoint after the midpoint
 * check-in, PAYOUT_SPLIT.final after retrieval once the dispute window closes with no
 * open incident.
 */
import type { Booking, HostEarnings, Incident, ISODateTime, Payout, PayoutMilestone, PriceBreakdown } from "../types";
import { notImplemented } from "./notImplemented";

/**
 * [midpoint 40%, final 60%] of price.hostPayout, both "held". The two amounts always sum
 * exactly to hostPayout (put any rounding remainder on the final payout).
 */
export function createPayouts(price: PriceBreakdown): Payout[] {
  void price;
  return notImplemented("#11");
}

/**
 * midpoint: booking status is midpoint_checked or later (retrieved, completed).
 * final: booking status is completed and there is no open incident for this booking.
 * Never for cancelled/declined bookings or an already released payout.
 */
export function canReleasePayout(booking: Booking, milestone: PayoutMilestone, incidents: Incident[]): boolean {
  void booking;
  void milestone;
  void incidents;
  return notImplemented("#11");
}

/** Returns a new booking with that payout released at `now`. Throws if not allowed. */
export function releasePayout(
  booking: Booking,
  milestone: PayoutMilestone,
  now: ISODateTime,
  incidents: Incident[],
): Booking {
  void booking;
  void milestone;
  void now;
  void incidents;
  return notImplemented("#11");
}

/**
 * Totals across `bookings` (pass only one host's bookings): total = Σ hostPayout of paid-or-later,
 * non-cancelled bookings; paid = Σ released payouts; pending = total − paid.
 */
export function hostEarnings(bookings: Booking[]): HostEarnings {
  void bookings;
  return notImplemented("#11");
}
