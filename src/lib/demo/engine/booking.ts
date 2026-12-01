/**
 * Booking lifecycle (issue #10). Pure functions; never mutate the input booking.
 *
 * requested → accepted → signed → paid → moved_in → midpoint_checked → retrieved → completed
 * requested → declined;  any state before retrieved → cancelled
 *
 * Payout amounts and releases live in `payouts.ts`; the store composes the two.
 */
import type {
  Booking,
  BookingEvent,
  Box,
  ISODateTime,
  Listing,
  Person,
  PriceBreakdown,
  SpaceEstimate,
  StorageNeeds,
} from "../types";
import { notImplemented } from "./notImplemented";

/**
 * Creates a booking in "requested" with:
 * respondBy = now + HOST_RESPONSE_HOURS; midpointAt = midpointOf(start, end);
 * checkInDueAt = midpointAt + CHECK_IN_WINDOW_HOURS; boxes = []; payouts = [];
 * a "request" timeline event by the student.
 */
export function createBooking(input: {
  id: string;
  listing: Listing;
  student: Person;
  needs: StorageNeeds;
  estimate: SpaceEstimate;
  price: PriceBreakdown;
  now: ISODateTime;
}): Booking {
  void input;
  return notImplemented("#10");
}

/** Next id after the highest existing "HB-<n>" (first is "HB-101"). */
export function nextBookingId(bookings: Booking[]): string {
  void bookings;
  return notImplemented("#10");
}

/** Whether `event` is allowed from the booking's current status (and time, for close_dispute_window). */
export function canTransition(booking: Booking, event: BookingEvent, now: ISODateTime): boolean {
  void booking;
  void event;
  void now;
  return notImplemented("#10");
}

/**
 * Applies `event` at `now` and returns a new booking. Throws on an invalid transition.
 * Sets the matching timestamp (acceptedAt, signedAt/signedBy, paidAt, movedInAt, checkedInAt,
 * retrievalAt, retrievedAt + disputeWindowEndsAt = retrievedAt + DISPUTE_WINDOW_HOURS,
 * completedAt, cancelledAt/cancelReason) and appends a timeline event.
 * "pay" creates the boxes (createBoxes, status "packed"); "move_in" marks them "stored";
 * "retrieve" marks stored boxes "returned". "schedule_retrieval" keeps the status.
 * "close_dispute_window" is allowed only when now ≥ disputeWindowEndsAt.
 */
export function transition(booking: Booking, event: BookingEvent, now: ISODateTime): Booking {
  void booking;
  void event;
  void now;
  return notImplemented("#10");
}

/**
 * One Box per box and large item in booking.needs, ids "<bookingId>-01", "-02", … (boxes by
 * size small→large, then large items), status "packed", with a history entry at `now`.
 */
export function createBoxes(booking: Booking, now: ISODateTime): Box[] {
  void booking;
  void now;
  return notImplemented("#10");
}

/** 0–100 share of the storage period (startDate..endDate) that has passed at `now`. */
export function percentElapsed(booking: Booking, now: ISODateTime): number {
  void booking;
  void now;
  return notImplemented("#10");
}
