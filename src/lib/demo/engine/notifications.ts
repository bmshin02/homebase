/**
 * Notification copy (issue #28). Pure functions: given a booking and the names involved,
 * they return the notifications the reducer appends. The reducer gives them ids
 * ("notif-<n>") and the time; these functions only decide who hears what.
 *
 * Rule: every booking event tells the other party (and sometimes both, when each has
 * something to do next). Every notification links into a portal tab.
 */
import { DISPUTE_WINDOW_HOURS, HOST_RESPONSE_HOURS } from "../config";
import type { Booking, BookingEvent, ISODateTime, Payout, Role } from "../types";
import { formatCents } from "./money";

export interface NotificationInput {
  role: Role;
  title: string;
  body: string;
  href?: string;
}

/** Display names for one booking's notifications. */
export interface NotificationNames {
  student: string; // student first name
  host: string; // host first name
  place: string; // listing title
}

/** Portal tabs notifications link to (see src/lib/demo/README.md). */
export const NOTIFICATION_HREFS = {
  homeownerBookings: "/homeowner/bookings",
  homeownerInventory: "/homeowner/inventory",
  homeownerEarnings: "/homeowner/earnings",
  studentBookings: "/student/bookings",
  studentBoxes: "/student/boxes",
  studentPayments: "/student/payments",
} as const;

const H = NOTIFICATION_HREFS;

/** "2027-06-15T17:00:00.000Z" → "Jun 15" (UTC, so it's the same on every machine). */
export function shortDate(at: ISODateTime): string {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}

/** Boxes plus large items the student asked to store. */
export function itemCount(booking: Pick<Booking, "needs">): number {
  const { boxes, largeItems } = booking.needs;
  const count = (rec: Partial<Record<string, number>>) =>
    Object.values(rec).reduce<number>((sum, n) => sum + Math.max(0, n ?? 0), 0);
  return count(boxes) + count(largeItems);
}

/** A new request: tells the host. */
export function requestNotifications(booking: Booking, names: NotificationNames): NotificationInput[] {
  return [
    {
      role: "homeowner",
      title: `New request: ${plural(itemCount(booking), "box", "boxes")}, ${plural(booking.estimate.days, "day")}`,
      body: `${names.student} wants to store at ${names.place} (${booking.id}). Respond within ${HOST_RESPONSE_HOURS} hours.`,
      href: H.homeownerBookings,
    },
  ];
}

/**
 * Notifications for a booking event. `booking` is the booking after the event was
 * applied (so box counts, dates and any refund are current).
 */
export function eventNotifications(
  booking: Booking,
  event: BookingEvent,
  names: NotificationNames,
): NotificationInput[] {
  const { id } = booking;
  const { host, student, place } = names;
  switch (event.type) {
    case "accept":
      return [
        {
          role: "student",
          title: `${host} accepted your request`,
          body: `${place} is yours for ${id}. Sign your storage contract to continue.`,
          href: H.studentBookings,
        },
      ];
    case "decline":
      return [
        {
          role: "student",
          title: "Request declined",
          body: `${place} can't take ${id}. Try another match nearby.`,
          href: H.studentBookings,
        },
      ];
    case "sign":
      return [
        {
          role: event.signerRole === "homeowner" ? "student" : "homeowner",
          title: `Contract signed: ${id}`,
          body: `${event.signerName} signed the storage contract. ${booking.signedBy && booking.hostSignedBy ? "Payment is next." : "The other signature is still needed."}`,
          href: event.signerRole === "homeowner" ? H.studentBookings : H.homeownerBookings,
        },
      ];
    case "pay":
      return [
        {
          role: "homeowner",
          title: `Booking confirmed: ${id}`,
          body: `${student} paid ${formatCents(booking.price.total)}. HomeBase holds your ${formatCents(booking.price.hostPayout)} payout until the check-in and retrieval.`,
          href: H.homeownerInventory,
        },
      ];
    case "move_in":
      return [
        {
          role: "student",
          title: "Your boxes are stored",
          body: `${plural(booking.boxes.length, "item")} checked in at ${place}.`,
          href: H.studentBoxes,
        },
        {
          role: "homeowner",
          title: `Move-in complete: ${id}`,
          body: `${plural(booking.boxes.length, "item")} scanned in. Midpoint check-in due ${shortDate(booking.checkInDueAt)}.`,
          href: H.homeownerInventory,
        },
      ];
    case "check_in":
      return [
        {
          role: "student",
          title: "Midpoint report ready",
          body: `${host} checked on your things at ${place}. Everything is accounted for.`,
          href: H.studentBoxes,
        },
      ];
    case "schedule_retrieval":
      return [
        {
          role: "homeowner",
          title: `Retrieval scheduled: ${id}`,
          body: `${student} will pick up on ${shortDate(event.at)}.`,
          href: H.homeownerInventory,
        },
      ];
    case "retrieve":
      return [
        {
          role: "student",
          title: "Your boxes are back",
          body: `Report any issue within ${DISPUTE_WINDOW_HOURS} hours, before the dispute window closes.`,
          href: H.studentBoxes,
        },
      ];
    case "close_dispute_window":
      return [
        {
          role: "student",
          title: `Booking complete: ${id}`,
          body: `The dispute window closed. Thanks for storing with ${host} at ${place}!`,
          href: H.studentBookings,
        },
      ];
    case "cancel":
      return cancelNotifications(booking, event, names);
  }
}

function cancelNotifications(
  booking: Booking,
  event: Extract<BookingEvent, { type: "cancel" }>,
  names: NotificationNames,
): NotificationInput[] {
  const by = event.by ?? "system";
  const reason = event.reason.trim() ? ` Reason: ${event.reason.trim()}` : "";
  const refund = booking.refund ? ` ${formatCents(booking.refund.amount)} is on its way back to you.` : "";
  const toStudent: NotificationInput = {
    role: "student",
    title: `Booking cancelled: ${booking.id}`,
    body: `${by === "homeowner" ? `${names.host} cancelled` : "HomeBase cancelled"} your booking at ${names.place}.${reason}${refund}`,
    href: H.studentBookings,
  };
  const toHost: NotificationInput = {
    role: "homeowner",
    title: `Booking cancelled: ${booking.id}`,
    body: `${by === "student" ? `${names.student} cancelled` : "HomeBase cancelled"} the booking at ${names.place}.${reason}`,
    href: H.homeownerBookings,
  };
  if (by === "student") return [toHost];
  if (by === "homeowner") return [toStudent];
  return [toStudent, toHost];
}

/**
 * A payout release: "40% payout released: $110.52 for HB-102" to the host, plus a short
 * note to the student that their held payment moved on. Student first, host last.
 */
export function payoutNotifications(booking: Booking, payout: Payout, names: NotificationNames): NotificationInput[] {
  const after =
    payout.milestone === "midpoint" ? "after the midpoint check-in" : "after the dispute window closed";
  return [
    {
      role: "student",
      title: `Your host was paid ${payout.pct}% ${after}`,
      body: `HomeBase released ${formatCents(payout.amount)} of your ${booking.id} payment to ${names.host}.`,
      href: H.studentPayments,
    },
    {
      role: "homeowner",
      title: `${payout.pct}% payout released: ${formatCents(payout.amount)} for ${booking.id}`,
      body:
        payout.milestone === "midpoint"
          ? `Thanks for the midpoint check-in at ${names.place}. The other ${100 - payout.pct}% follows retrieval.`
          : `${booking.id} is complete. Thanks for hosting ${names.student} at ${names.place}!`,
      href: H.homeownerEarnings,
    },
  ];
}
