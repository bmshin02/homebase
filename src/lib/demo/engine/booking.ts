/**
 * Booking lifecycle (issue #10). Pure functions; never mutate the input booking.
 *
 * requested → accepted → signed → paid → moved_in → midpoint_checked → retrieved → completed
 * requested → declined;  any state before retrieved → cancelled
 *
 * Payout amounts and releases live in `payouts.ts`; the store composes the two.
 */
import { CHECK_IN_WINDOW_HOURS, DISPUTE_WINDOW_HOURS, HOST_RESPONSE_HOURS } from "../config";
import type {
  Booking,
  BookingEvent,
  BookingStatus,
  Box,
  BoxSize,
  BoxStatus,
  ISODateTime,
  LargeItemKind,
  Listing,
  Person,
  PriceBreakdown,
  ScanStage,
  SpaceEstimate,
  StorageNeeds,
  TimelineEvent,
} from "../types";
import { barcodeFor, checkStoredBoxes, storePackedBoxes } from "./boxes";
import { addHours, isBefore, midpointOf, percentBetween, startOfDay } from "./dates";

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
  const { id, listing, student, now } = input;
  const needs = structuredClone(input.needs);
  const midpointAt = midpointOf(needs.startDate, needs.endDate);
  return {
    id,
    listingId: listing.id,
    studentId: student.id,
    hostId: listing.hostId,
    startDate: needs.startDate,
    endDate: needs.endDate,
    needs,
    estimate: structuredClone(input.estimate),
    price: structuredClone(input.price),
    status: "requested",
    requestedAt: now,
    respondBy: addHours(now, HOST_RESPONSE_HOURS),
    midpointAt,
    checkInDueAt: addHours(midpointAt, CHECK_IN_WINDOW_HOURS),
    boxes: [],
    payouts: [],
    timeline: [{ id: `${id}-ev-1`, type: "request", at: now, actor: "student" }],
  };
}

/** Next id after the highest existing "HB-<n>" (first is "HB-101"). */
export function nextBookingId(bookings: Booking[]): string {
  let max = 100;
  for (const { id } of bookings) {
    const match = /^HB-(\d+)$/.exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `HB-${max + 1}`;
}

/** Statuses each event may be applied from. */
const ALLOWED_FROM: Record<BookingEvent["type"], readonly BookingStatus[]> = {
  accept: ["requested"],
  decline: ["requested"],
  sign: ["accepted"],
  pay: ["signed"],
  move_in: ["paid"],
  check_in: ["moved_in"],
  schedule_retrieval: ["moved_in", "midpoint_checked"],
  retrieve: ["midpoint_checked"],
  close_dispute_window: ["retrieved"],
  cancel: ["requested", "accepted", "signed", "paid", "moved_in", "midpoint_checked"],
};

/** Who performs each event, for the timeline. */
const ACTOR: Record<BookingEvent["type"], TimelineEvent["actor"]> = {
  accept: "homeowner",
  decline: "homeowner",
  sign: "student",
  pay: "student",
  move_in: "student",
  check_in: "homeowner",
  schedule_retrieval: "student",
  retrieve: "homeowner",
  close_dispute_window: "system",
  cancel: "system",
};

/** Whether `event` is allowed from the booking's current status (and time, for close_dispute_window). */
export function canTransition(booking: Booking, event: BookingEvent, now: ISODateTime): boolean {
  if (event.type === "sign") {
    if (!event.signerName.trim()) return false;
    return event.signerRole === "homeowner"
      ? (booking.status === "accepted" || booking.status === "signed") && !booking.hostSignedBy
      : booking.status === "accepted" && !booking.signedBy;
  }
  if (!ALLOWED_FROM[event.type].includes(booking.status)) return false;
  if (event.type === "pay") return Boolean(booking.signedBy && booking.hostSignedBy);
  if (event.type === "close_dispute_window") {
    return booking.disputeWindowEndsAt !== undefined && !isBefore(now, booking.disputeWindowEndsAt);
  }
  return true;
}

/**
 * Applies `event` at `now` and returns a new booking. Throws on an invalid transition.
 * Sets the matching timestamp (acceptedAt, signedAt/signedBy, paidAt, movedInAt, checkedInAt,
 * retrievalAt, retrievedAt + disputeWindowEndsAt = retrievedAt + DISPUTE_WINDOW_HOURS,
 * completedAt, cancelledAt/cancelReason) and appends a timeline event.
 * "pay" creates the boxes (createBoxes, status "packed"); "move_in" marks packed boxes
 * "stored" with a sample move-in photo; "check_in" adds a midpoint history entry and photo
 * to stored boxes not yet scanned at the midpoint; "retrieve" marks stored boxes "returned". "schedule_retrieval" keeps the status.
 * "close_dispute_window" is allowed only when now ≥ disputeWindowEndsAt.
 */
export function transition(booking: Booking, event: BookingEvent, now: ISODateTime): Booking {
  if (!canTransition(booking, event, now)) {
    throw new Error(`Cannot ${event.type} a ${booking.status} booking`);
  }

  const timelineEvent: TimelineEvent = {
    id: `${booking.id}-ev-${booking.timeline.length + 1}`,
    type: event.type,
    at: now,
    actor: event.type === "sign" ? (event.signerRole ?? "student") : ACTOR[event.type],
  };
  const next: Booking = { ...booking, timeline: [...booking.timeline, timelineEvent] };

  switch (event.type) {
    case "accept":
      return { ...next, status: "accepted", acceptedAt: now };
    case "decline":
      return { ...next, status: "declined", declinedAt: now };
    case "sign": {
      const name = event.signerName.trim();
      timelineEvent.note = `Signed by ${name}`;
      const signed = event.signerRole === "homeowner"
        ? { ...next, hostSignedBy: name, hostSignedAt: now }
        : { ...next, signedBy: name, signedAt: now };
      return { ...signed, status: signed.signedBy && signed.hostSignedBy ? "signed" : "accepted" };
    }
    case "pay":
      return { ...next, status: "paid", paidAt: now, boxes: createBoxes(booking, now) };
    case "move_in":
      return {
        ...next,
        status: "moved_in",
        movedInAt: now,
        boxes: storePackedBoxes(booking.boxes, now),
      };
    case "check_in":
      return {
        ...next,
        status: "midpoint_checked",
        checkedInAt: now,
        boxes: checkStoredBoxes(booking.boxes, now),
      };
    case "schedule_retrieval":
      timelineEvent.note = `Retrieval scheduled for ${event.at}`;
      return { ...next, retrievalAt: event.at };
    case "retrieve":
      return {
        ...next,
        status: "retrieved",
        retrievedAt: now,
        disputeWindowEndsAt: addHours(now, DISPUTE_WINDOW_HOURS),
        boxes: updateBoxes(booking.boxes, "stored", "returned", "return", now),
      };
    case "close_dispute_window":
      return { ...next, status: "completed", completedAt: now };
    case "cancel":
      timelineEvent.note = event.reason;
      return {
        ...next,
        status: "cancelled",
        cancelledAt: now,
        cancelReason: event.reason,
        cancelledBy: event.by ?? "system",
      };
  }
}

/** New box list: boxes in status `from` move to `to` with a history entry; others are unchanged. */
function updateBoxes(
  boxes: Box[],
  from: BoxStatus,
  to: BoxStatus,
  stage: ScanStage,
  now: ISODateTime,
): Box[] {
  return boxes.map((box) =>
    box.status === from
      ? { ...box, status: to, history: [...box.history, { at: now, status: to, stage }] }
      : box,
  );
}

const BOX_SIZES: BoxSize[] = ["small", "medium", "large"];

/**
 * One Box per box, large item and custom box in booking.needs, ids "<bookingId>-01", "-02", …
 * (boxes by size small→large, then large items by kind name, then custom boxes in the order
 * entered), status "packed", with a history entry at `now`. Custom boxes get size "custom" and
 * their label (default "Custom box"); ones with a non-positive dimension are skipped, like the
 * calculator does. Every box gets `barcode` = barcodeFor(id), e.g. "HB1:HB-102-03".
 */
export function createBoxes(booking: Booking, now: ISODateTime): Box[] {
  const items: Pick<Box, "size" | "label">[] = [];
  for (const size of BOX_SIZES) {
    for (let i = 0; i < (booking.needs.boxes[size] ?? 0); i++) items.push({ size });
  }
  const kinds = (Object.keys(booking.needs.largeItems) as LargeItemKind[]).sort();
  for (const kind of kinds) {
    for (let i = 0; i < (booking.needs.largeItems[kind] ?? 0); i++) items.push({ size: kind });
  }
  for (const custom of booking.needs.customBoxes ?? []) {
    const dims = [custom.lengthIn, custom.widthIn, custom.heightIn];
    if (!dims.every((d) => Number.isFinite(d) && d > 0)) continue;
    const label = custom.label?.trim() || "Custom box";
    const count = Number.isFinite(custom.count) ? Math.floor(custom.count) : 0;
    for (let i = 0; i < count; i++) items.push({ size: "custom", label });
  }
  return items.map((item, i) => {
    const id = `${booking.id}-${String(i + 1).padStart(2, "0")}`;
    return {
      id,
      bookingId: booking.id,
      ...item,
      barcode: barcodeFor(id),
      status: "packed",
      photos: [],
      history: [{ at: now, status: "packed" }],
    };
  });
}

/** 0–100 share of the storage period (startDate..endDate) that has passed at `now`. */
export function percentElapsed(booking: Booking, now: ISODateTime): number {
  return percentBetween(startOfDay(booking.startDate), startOfDay(booking.endDate), now);
}
