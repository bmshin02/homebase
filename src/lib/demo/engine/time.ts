/**
 * Demo clock (issue #25). Pure functions: what happens on their own to bookings when the
 * simulated clock moves forward, which deadlines were missed, and countdown text for the UI.
 */
import type { Booking, BookingEvent, ISODate, ISODateTime, PayoutMilestone, Role } from "../types";
import { isBefore } from "./dates";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Countdowns switch from hours to days at this many hours. */
const HOURS_UNTIL_DAYS = 48;

// ---------- display helpers ----------

function unit(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "45 minutes", "32 hours", "3 days" for a non-negative span in ms (rounded down). */
function span(ms: number): string {
  if (ms < HOUR) return unit(Math.max(1, Math.floor(ms / MINUTE)), "minute");
  if (ms < HOURS_UNTIL_DAYS * HOUR) return unit(Math.floor(ms / HOUR), "hour");
  return unit(Math.floor(ms / DAY), "day");
}

/**
 * Countdown to a deadline on the demo clock: "Due in 45 minutes", "Due in 32 hours",
 * "Due in 3 days", "Overdue by 2 hours", or "Due now" within a minute either side.
 * Hours below 48 hours, days from there; always rounded down.
 */
export function formatCountdown(now: ISODateTime, dueAt: ISODateTime): string {
  const diff = new Date(dueAt).getTime() - new Date(now).getTime();
  if (Math.abs(diff) < MINUTE) return "Due now";
  return diff > 0 ? `Due in ${span(diff)}` : `Overdue by ${span(-diff)}`;
}

/** Whether `dueAt` has passed at `now` (a deadline exactly at `now` isn't overdue yet). */
export function isOverdue(now: ISODateTime, dueAt: ISODateTime): boolean {
  return isBefore(dueAt, now);
}

/**
 * "2027-06-15T17:00:00.000Z" → "Jun 15", or "Jun 15, 2027" with `withYear`. Takes a moment
 * or a calendar date. UTC, so it reads the same on every machine.
 */
export function formatDemoDate(at: ISODateTime | ISODate, options: { withYear?: boolean } = {}): string {
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(options.withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

// ---------- background bookings ----------

/** A step a booking takes on its own once its time has come. */
export interface ScheduledStep {
  event: BookingEvent;
  /** When it happens: the scheduled time, not the current clock. */
  at: ISODateTime;
  /** Payout to release right after the step, if the payout rules allow it. */
  release?: PayoutMilestone;
}

/**
 * The next step a background booking takes by `now`, or null. Only bookings past payment
 * move on their own (requests, contracts and payment need a person):
 * moved_in → check-in at midpointAt (then the 40%);
 * midpoint_checked with a scheduled retrieval → retrieve at retrievalAt;
 * retrieved → close the dispute window at disputeWindowEndsAt (then the 60%).
 * Call it again after applying a step: one jump can cover several.
 */
export function nextScheduledStep(booking: Booking, now: ISODateTime): ScheduledStep | null {
  const due = (at: ISODateTime | undefined): at is ISODateTime => at !== undefined && !isBefore(now, at);
  switch (booking.status) {
    case "moved_in":
      return due(booking.midpointAt) ? { event: { type: "check_in" }, at: booking.midpointAt, release: "midpoint" } : null;
    case "midpoint_checked":
      return due(booking.retrievalAt) ? { event: { type: "retrieve" }, at: booking.retrievalAt } : null;
    case "retrieved":
      return due(booking.disputeWindowEndsAt)
        ? { event: { type: "close_dispute_window" }, at: booking.disputeWindowEndsAt, release: "final" }
        : null;
    default:
      return null;
  }
}

// ---------- deadline reminders ----------

export interface DeadlineReminder {
  role: Role; // who should have acted
  title: string; // unique per booking and deadline, so it doubles as the dedupe key
  body: string;
  href: string;
  at: ISODateTime; // the missed deadline
}

/**
 * Deadlines on `booking` that have passed at `now` without being met: the host response
 * (still requested after respondBy) and the midpoint check-in (still moved_in after
 * checkInDueAt).
 */
export function overdueReminders(booking: Booking, now: ISODateTime): DeadlineReminder[] {
  const { id } = booking;
  if (booking.status === "requested" && isOverdue(now, booking.respondBy)) {
    return [
      {
        role: "homeowner",
        title: `Response overdue: ${id}`,
        body: `The request for ${id} was due a response by ${formatDemoDate(booking.respondBy)}. Accept or decline it.`,
        href: "/homeowner/bookings",
        at: booking.respondBy,
      },
    ];
  }
  if (booking.status === "moved_in" && isOverdue(now, booking.checkInDueAt)) {
    return [
      {
        role: "homeowner",
        title: `Midpoint check-in overdue: ${id}`,
        body: `The midpoint check-in for ${id} was due ${formatDemoDate(booking.checkInDueAt)}. Submit it to release the 40% payout.`,
        href: "/homeowner/inventory",
        at: booking.checkInDueAt,
      },
    ];
  }
  return [];
}
