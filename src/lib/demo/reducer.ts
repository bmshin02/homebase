/**
 * Demo store reducer (issue #12). Composes the engine (calculator, pricing, booking,
 * payouts) into one shared state for both roles.
 *
 * Pure: never mutates its input, never reads Date.now() or Math.random(). Every id it
 * creates (bookings, notifications, incidents, messages, listings) is derived from the
 * state, so the same actions always produce the same state. Invalid actions (unknown
 * id, a transition the booking doesn't allow) return the state unchanged.
 */
import { createSeedState } from "./seed";
import { DISPUTE_WINDOW_HOURS, HOST_RESPONSE_HOURS } from "./config";
import { createBooking, canTransition, nextBookingId, transition } from "./engine/booking";
import { estimateSpace } from "./engine/calculator";
import { addHours, isBefore, startOfDay } from "./engine/dates";
import { formatCents } from "./engine/money";
import { canReleasePayout, createPayouts, releasePayout, settleCancellation } from "./engine/payouts";
import {
  canSimulateIssue,
  DEFAULT_RESOLUTION,
  describeIncident,
  HOST_CANCEL_REASON,
  markBoxMissing,
  missingBoxCandidate,
  nextIncidentId,
  resolveIncident,
  restoreMissingBox,
} from "./engine/incidents";
import { priceBooking } from "./engine/pricing";
import type {
  Booking,
  BookingEvent,
  BookingStatus,
  Box,
  BoxStatus,
  DemoMilestone,
  DemoState,
  Incident,
  IncidentType,
  ISODateTime,
  Listing,
  ListingDraft,
  PayoutMilestone,
  Role,
  ScanStage,
  StorageNeeds,
} from "./types";

export type DemoAction =
  | { type: "setRole"; role: Role }
  | { type: "setNeeds"; patch: Partial<StorageNeeds> }
  | { type: "requestBooking"; listingId: string }
  | { type: "acceptRequest"; bookingId: string }
  | { type: "declineRequest"; bookingId: string }
  | { type: "signContract"; bookingId: string; signerName: string }
  | { type: "pay"; bookingId: string }
  | { type: "scanBox"; boxId: string; stage: ScanStage }
  | { type: "addEvidence"; boxId: string; photo: string }
  | { type: "submitCheckIn"; bookingId: string }
  | { type: "scheduleRetrieval"; bookingId: string; at: ISODateTime }
  | { type: "completeRetrieval"; bookingId: string }
  | { type: "advanceTo"; milestone: DemoMilestone }
  | { type: "simulateIssue"; incidentType: IncidentType; bookingId?: string }
  | { type: "cancelBooking"; bookingId: string; reason: string }
  | { type: "resolveIssue"; incidentId: string; resolution: string }
  | { type: "upsertListing"; draft: ListingDraft }
  | { type: "setListingActive"; listingId: string; active: boolean }
  | { type: "sendMessage"; threadId: string; body: string }
  | { type: "markNotificationsRead"; role: Role }
  | { type: "reset" };

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case "setRole":
      return state.role === action.role ? state : { ...state, role: action.role };
    case "setNeeds":
      return { ...state, needs: { ...state.needs, ...action.patch } };
    case "requestBooking":
      return requestBooking(state, action.listingId);
    case "acceptRequest":
      return applyEvent(state, action.bookingId, { type: "accept" }, state.now);
    case "declineRequest":
      return applyEvent(state, action.bookingId, { type: "decline" }, state.now);
    case "signContract":
      return applyEvent(state, action.bookingId, { type: "sign", signerName: action.signerName }, state.now);
    case "pay":
      return applyEvent(state, action.bookingId, { type: "pay" }, state.now);
    case "scanBox":
      return scanBox(state, action.boxId, action.stage);
    case "addEvidence":
      return updateBox(state, action.boxId, (box) => ({ ...box, photos: [...box.photos, action.photo] }));
    case "submitCheckIn": {
      const next = applyEvent(state, action.bookingId, { type: "check_in" }, state.now);
      return next === state ? state : releaseIfAllowed(next, action.bookingId, "midpoint", state.now);
    }
    case "scheduleRetrieval":
      return applyEvent(state, action.bookingId, { type: "schedule_retrieval", at: action.at }, state.now);
    case "completeRetrieval":
      return applyEvent(state, action.bookingId, { type: "retrieve" }, state.now);
    case "advanceTo":
      return advanceTo(state, action.milestone);
    case "simulateIssue":
      return simulateIssue(state, action.incidentType, action.bookingId);
    case "cancelBooking":
      return cancelBooking(state, action.bookingId, action.reason);
    case "resolveIssue":
      return resolveIssue(state, action.incidentId, action.resolution);
    case "upsertListing":
      return upsertListing(state, action.draft);
    case "setListingActive":
      return setListingActive(state, action.listingId, action.active);
    case "sendMessage":
      return sendMessage(state, action.threadId, action.body);
    case "markNotificationsRead":
      return markNotificationsRead(state, action.role);
    case "reset":
      return createSeedState();
  }
}

/** Id the reducer gives a new listing created from `draft` (no `draft.id`). */
export function newListingId(state: DemoState, title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "space";
  const taken = new Set(state.listings.map((l) => l.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

// ---------- small state helpers ----------

function findBooking(state: DemoState, id: string): Booking | undefined {
  return state.bookings.find((b) => b.id === id);
}

function replaceBooking(state: DemoState, booking: Booking): DemoState {
  return { ...state, bookings: state.bookings.map((b) => (b.id === booking.id ? booking : b)) };
}

function listingTitle(state: DemoState, listingId: string): string {
  return state.listings.find((l) => l.id === listingId)?.title ?? "your space";
}

/** Moves the simulated clock to `at` if it's later; never backward. */
function clockTo(state: DemoState, at: ISODateTime): DemoState {
  return isBefore(state.now, at) ? { ...state, now: at } : state;
}

interface NotificationInput {
  role: Role;
  title: string;
  body: string;
  href?: string;
}

/** Appends notifications at `at` with deterministic ids ("notif-<n>"). */
function notify(state: DemoState, at: ISODateTime, ...items: NotificationInput[]): DemoState {
  if (items.length === 0) return state;
  const start = state.notifications.length;
  return {
    ...state,
    notifications: [
      ...state.notifications,
      ...items.map((item, i) => ({ id: `notif-${start + i + 1}`, at, read: false, ...item })),
    ],
  };
}

/** Appends a timeline event to a booking, using the engine's "<id>-ev-<n>" ids. */
function addTimeline(
  booking: Booking,
  type: Booking["timeline"][number]["type"],
  at: ISODateTime,
  actor: Booking["timeline"][number]["actor"],
  note?: string,
): Booking {
  return {
    ...booking,
    timeline: [
      ...booking.timeline,
      { id: `${booking.id}-ev-${booking.timeline.length + 1}`, type, at, actor, ...(note ? { note } : {}) },
    ],
  };
}

/** "2027-06-15T17:00:00.000Z" → "Jun 15" (UTC, so it's the same on every machine). */
function shortDate(at: ISODateTime): string {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function itemCount(needs: StorageNeeds): number {
  const boxes = Object.values(needs.boxes).reduce((sum, n) => sum + Math.max(0, n ?? 0), 0);
  const items = Object.values(needs.largeItems).reduce((sum, n) => sum + Math.max(0, n ?? 0), 0);
  return boxes + items;
}

function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}

// ---------- bookings ----------

function requestBooking(state: DemoState, listingId: string): DemoState {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing) return state;
  const estimate = estimateSpace(state.needs);
  const price = priceBooking(listing, state.needs, state.movingOptions);
  const id = nextBookingId(state.bookings);
  const booking = createBooking({
    id,
    listing,
    student: state.student,
    needs: state.needs,
    estimate,
    price,
    now: state.now,
  });
  const next: DemoState = { ...state, bookings: [...state.bookings, booking], activeBookingId: id };
  return notify(next, state.now, {
    role: "homeowner",
    title: `New request: ${plural(itemCount(booking.needs), "box", "boxes")}, ${plural(estimate.days, "day")}`,
    body: `${state.student.firstName} wants to store at ${listing.title} (${id}). Respond within ${HOST_RESPONSE_HOURS} hours.`,
    href: "/homeowner/bookings",
  });
}

/**
 * Applies a booking event at `now` (no-op if the booking is unknown or the transition
 * isn't allowed). "pay" also creates the held 40/60 payouts. Notifies the other party.
 */
function applyEvent(state: DemoState, bookingId: string, event: BookingEvent, now: ISODateTime): DemoState {
  const booking = findBooking(state, bookingId);
  if (!booking || !canTransition(booking, event, now)) return state;
  let next = transition(booking, event, now);
  if (event.type === "pay") next = { ...next, payouts: createPayouts(next.price) };
  return notify(replaceBooking(state, next), now, ...eventNotifications(state, next, event));
}

/** Cancels as the current role, applying the refund policy (see cancelWithRefund). */
function cancelBooking(state: DemoState, bookingId: string, reason: string): DemoState {
  return cancelWithRefund(state, bookingId, reason, state.role);
}

/**
 * Cancels a booking and settles the money (engine/payouts.ts settleCancellation, policy in
 * config.ts): records booking.refund once paid, releases what the host keeps, cancels the
 * rest of the payouts, marks stored boxes returned (the student collects them), and tells
 * both roles. No-op if the booking can't be cancelled.
 */
function cancelWithRefund(state: DemoState, bookingId: string, reason: string, by: Role | "system"): DemoState {
  const booking = findBooking(state, bookingId);
  const now = state.now;
  const event: BookingEvent = { type: "cancel", reason, by };
  if (!booking || !canTransition(booking, event, now)) return state;
  const settlement = settleCancellation(booking, now);

  let s = applyEvent(state, bookingId, event, now);
  let next: Booking = { ...findBooking(s, bookingId)!, payouts: settlement.payouts };
  // The student collects whatever is in storage, which frees the host's space.
  next = {
    ...next,
    boxes: next.boxes.map((box) =>
      box.status === "stored"
        ? {
            ...box,
            status: "returned",
            history: [...box.history, { at: now, status: "returned", stage: "return", note: "Collected after cancellation" }],
          }
        : box,
    ),
  };
  if (settlement.stage !== "before_payment") {
    next = { ...next, refund: { amount: settlement.refund, at: now, reason: settlement.summary } };
  }
  for (const payout of settlement.payouts) {
    const before = booking.payouts.find((p) => p.milestone === payout.milestone);
    if (payout.status === "released" && before?.status !== "released") {
      next = addTimeline(next, "payout_released", now, "system", `${formatCents(payout.amount)} kept by the host after cancellation`);
    }
  }
  s = replaceBooking(s, next);

  const paid = settlement.stage !== "before_payment";
  return notify(
    s,
    now,
    {
      role: "student",
      title: paid ? `Refund for ${bookingId}: ${formatCents(settlement.refund)}` : `${bookingId} cancelled`,
      body: settlement.summary,
      href: "/student/payments",
    },
    {
      role: "homeowner",
      title: `${bookingId} cancelled`,
      body:
        settlement.hostKeeps > 0
          ? `You keep ${formatCents(settlement.hostKeeps)} of your payout. The rest is cancelled.`
          : paid
            ? "The student was refunded in full; there is no payout for this booking."
            : "Nothing was charged for this booking.",
      href: "/homeowner/earnings",
    },
  );
}

function eventNotifications(state: DemoState, booking: Booking, event: BookingEvent): NotificationInput[] {
  const { id } = booking;
  const place = listingTitle(state, booking.listingId);
  const host = state.homeowner.firstName;
  const student = state.student.firstName;
  switch (event.type) {
    case "accept":
      return [
        {
          role: "student",
          title: `${host} accepted your request`,
          body: `${place} is yours for ${id}. Sign your storage contract to continue.`,
          href: "/student/bookings",
        },
      ];
    case "decline":
      return [
        {
          role: "student",
          title: "Request declined",
          body: `${place} can't take ${id}. Try another match nearby.`,
          href: "/student/bookings",
        },
      ];
    case "sign":
      return [
        {
          role: "homeowner",
          title: `Contract signed: ${id}`,
          body: `${event.signerName} signed the storage contract. Payment is next.`,
          href: "/homeowner/bookings",
        },
      ];
    case "pay":
      return [
        {
          role: "homeowner",
          title: `Booking confirmed: ${id}`,
          body: `${student} paid ${formatCents(booking.price.total)}. HomeBase holds your ${formatCents(booking.price.hostPayout)} payout until the check-in and retrieval.`,
          href: "/homeowner/inventory",
        },
      ];
    case "move_in":
      return [
        {
          role: "student",
          title: "Your boxes are stored",
          body: `${plural(booking.boxes.length, "item")} checked in at ${place}.`,
          href: "/student/boxes",
        },
        {
          role: "homeowner",
          title: `Move-in complete: ${id}`,
          body: `${plural(booking.boxes.length, "item")} scanned in. Midpoint check-in due ${shortDate(booking.checkInDueAt)}.`,
          href: "/homeowner/inventory",
        },
      ];
    case "check_in":
      return [
        {
          role: "student",
          title: "Midpoint report ready",
          body: `${host} checked on your things at ${place}. Everything is accounted for.`,
          href: "/student/boxes",
        },
      ];
    case "schedule_retrieval":
      return [
        {
          role: "homeowner",
          title: `Retrieval scheduled: ${id}`,
          body: `${student} will pick up on ${shortDate(event.at)}.`,
          href: "/homeowner/inventory",
        },
      ];
    case "retrieve":
      return [
        {
          role: "student",
          title: "Your boxes are back",
          body: `Report any issue within ${DISPUTE_WINDOW_HOURS} hours, before the dispute window closes.`,
          href: "/student/boxes",
        },
      ];
    case "close_dispute_window":
    case "cancel":
      return [];
  }
}

/** Releases a payout if the payout rules allow it, and tells the host. */
function releaseIfAllowed(
  state: DemoState,
  bookingId: string,
  milestone: PayoutMilestone,
  now: ISODateTime,
): DemoState {
  const booking = findBooking(state, bookingId);
  if (!booking || !canReleasePayout(booking, milestone, state.incidents)) return state;
  const next = releasePayout(booking, milestone, now, state.incidents);
  const payout = next.payouts.find((p) => p.milestone === milestone)!;
  return notify(replaceBooking(state, next), now, {
    role: "homeowner",
    title: `${milestone === "midpoint" ? "Midpoint" : "Final"} payout released: ${formatCents(payout.amount)}`,
    body: `${payout.pct}% of your ${booking.id} payout is on its way.`,
    href: "/homeowner/earnings",
  });
}

// ---------- boxes ----------

function updateBox(state: DemoState, boxId: string, fn: (box: Box, booking: Booking) => Box): DemoState {
  const booking = state.bookings.find((b) => b.boxes.some((box) => box.id === boxId));
  if (!booking) return state;
  return replaceBooking(state, {
    ...booking,
    boxes: booking.boxes.map((box) => (box.id === boxId ? fn(box, booking) : box)),
  });
}

const SCAN_STATUS: Record<ScanStage, BoxStatus | null> = {
  move_in: "stored",
  midpoint: null, // keep the current status
  return: "returned",
};

/**
 * Records a scan in the box history. When the last box of a paid booking is scanned
 * in at move-in, the booking itself moves in.
 */
function scanBox(state: DemoState, boxId: string, stage: ScanStage): DemoState {
  const next = updateBox(state, boxId, (box) => {
    const status = SCAN_STATUS[stage] ?? box.status;
    return { ...box, status, history: [...box.history, { at: state.now, status, stage }] };
  });
  if (next === state || stage !== "move_in") return next;
  const booking = next.bookings.find((b) => b.boxes.some((box) => box.id === boxId))!;
  if (booking.status === "paid" && booking.boxes.every((box) => box.status === "stored")) {
    return applyEvent(next, booking.id, { type: "move_in" }, state.now);
  }
  return next;
}

// ---------- advanceTo ----------

const MILESTONES: DemoMilestone[] = ["acceptance", "signing", "move_in", "midpoint", "retrieval", "final_payout"];

/** Statuses advanceTo can work from (declined and cancelled stop it). */
const PROGRESS: ReadonlySet<BookingStatus> = new Set([
  "requested",
  "accepted",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
]);

/** 17:00 UTC on a calendar date: when demo drop-offs and pickups happen. */
function fivePm(date: string): ISODateTime {
  return addHours(startOfDay(date), 17);
}

/**
 * Runs every milestone up to `target` in order on the active booking. Each milestone
 * moves the clock to its own time (never backward) and performs only the steps the
 * booking hasn't reached yet, so jumping ahead always leaves a valid booking.
 */
function advanceTo(state: DemoState, target: DemoMilestone): DemoState {
  const id = state.activeBookingId;
  if (!id || !findBooking(state, id)) return state;
  let s = state;
  for (const milestone of MILESTONES.slice(0, MILESTONES.indexOf(target) + 1)) {
    if (!PROGRESS.has(findBooking(s, id)!.status)) break;
    s = runMilestone(s, id, milestone);
  }
  return s;
}

function runMilestone(state: DemoState, id: string, milestone: DemoMilestone): DemoState {
  let s = state;
  const booking = () => findBooking(s, id)!;
  const step = (event: BookingEvent) => {
    s = applyEvent(s, id, event, s.now);
  };

  switch (milestone) {
    case "acceptance":
      s = clockTo(s, addHours(booking().requestedAt, 1));
      if (booking().status === "requested") step({ type: "accept" });
      return s;
    case "signing":
      if (booking().status === "accepted") step({ type: "sign", signerName: s.student.firstName });
      return s;
    case "move_in":
      s = clockTo(s, fivePm(booking().startDate));
      if (booking().status === "signed") step({ type: "pay" });
      if (booking().status === "paid") step({ type: "move_in" });
      return s;
    case "midpoint":
      s = clockTo(s, booking().midpointAt);
      if (booking().status === "moved_in") step({ type: "check_in" });
      return releaseIfAllowed(s, id, "midpoint", s.now);
    case "retrieval": {
      const status = booking().status;
      if ((status === "moved_in" || status === "midpoint_checked") && !booking().retrievalAt) {
        step({ type: "schedule_retrieval", at: fivePm(booking().endDate) });
      }
      s = clockTo(s, booking().retrievalAt ?? fivePm(booking().endDate));
      if (booking().status === "midpoint_checked") step({ type: "retrieve" });
      return s;
    }
    case "final_payout": {
      const endsAt = booking().disputeWindowEndsAt;
      if (!endsAt) return s;
      s = clockTo(s, endsAt);
      if (booking().status === "retrieved") step({ type: "close_dispute_window" });
      return releaseIfAllowed(s, id, "final", s.now);
    }
  }
}

// ---------- incidents ----------

/**
 * Opens an incident on `bookingId` (default: the active booking); rules in engine/incidents.ts.
 * No-op when the booking's status doesn't allow that issue or one of the same type is open.
 * - missing_box: marks the last stored (else returned) box missing; the 60% stays held.
 * - overdue_checkin: the 40% stays held until it's resolved.
 * - cancellation: the host cancels and the refund policy applies right away.
 */
function simulateIssue(state: DemoState, type: IncidentType, bookingId?: string): DemoState {
  const targetId = bookingId ?? state.activeBookingId;
  const booking = targetId ? findBooking(state, targetId) : undefined;
  if (!booking || !canSimulateIssue(booking, type, state.incidents)) return state;
  const now = state.now;
  const incidentId = nextIncidentId(state.incidents);

  let base = state;
  if (type === "cancellation") {
    base = cancelWithRefund(state, booking.id, HOST_CANCEL_REASON, "homeowner");
    if (base === state) return state;
  }
  let next = findBooking(base, booking.id)!;
  const box = type === "missing_box" ? missingBoxCandidate(next) : undefined;
  const boxId = box?.id;
  if (box) next = markBoxMissing(next, box.id, incidentId, now);
  const description = describeIncident(type, next, {
    box,
    hostName: state.homeowner.firstName,
    refundText: next.refund?.reason,
  });
  next = addTimeline(next, "incident_opened", now, "system", description);

  const incident: Incident = {
    id: incidentId,
    bookingId: booking.id,
    type,
    status: "open",
    openedAt: now,
    ...(boxId ? { boxId } : {}),
    description,
  };
  const s: DemoState = { ...replaceBooking(base, next), incidents: [...base.incidents, incident] };
  return notify(
    s,
    now,
    { role: "student", title: `Issue opened: ${booking.id}`, body: description, href: "/student/bookings" },
    { role: "homeowner", title: `Issue opened: ${booking.id}`, body: description, href: "/homeowner/inventory" },
  );
}

/**
 * Resolves an open incident (empty text gets a default resolution):
 * - missing_box: the box goes back (returned after retrieval, else its earlier status), and
 *   a final 60% held only by this incident is released if the dispute window has closed.
 * - overdue_checkin: performs the check-in if the booking is still moved_in and releases the 40%.
 * - cancellation: just closes it; the refund was applied when it opened.
 */
function resolveIssue(state: DemoState, incidentId: string, text: string): DemoState {
  const incident = state.incidents.find((i) => i.id === incidentId);
  if (!incident || incident.status !== "open") return state;
  const now = state.now;
  const resolution = text.trim() || DEFAULT_RESOLUTION[incident.type];

  let s: DemoState = { ...state, incidents: resolveIncident(state.incidents, incidentId, resolution, now) };
  const booking = findBooking(s, incident.bookingId);
  if (booking) {
    let next = booking;
    if (incident.type === "missing_box" && incident.boxId) {
      next = restoreMissingBox(next, incident.boxId, resolution, now);
    }
    s = replaceBooking(s, addTimeline(next, "incident_resolved", now, "system", resolution));
  }
  s = notify(
    s,
    now,
    { role: "student", title: `Issue resolved: ${incident.bookingId}`, body: resolution, href: "/student/bookings" },
    { role: "homeowner", title: `Issue resolved: ${incident.bookingId}`, body: resolution, href: "/homeowner/inventory" },
  );
  if (incident.type === "overdue_checkin") {
    if (findBooking(s, incident.bookingId)?.status === "moved_in") {
      s = applyEvent(s, incident.bookingId, { type: "check_in" }, now);
    }
    s = releaseIfAllowed(s, incident.bookingId, "midpoint", now);
  }
  return releaseIfAllowed(s, incident.bookingId, "final", now);
}

// ---------- listings ----------

/** Minimal My Spaces support (P2 #34 builds the UI): create or update one of the demo host's listings. */
function upsertListing(state: DemoState, draft: ListingDraft): DemoState {
  const existing = draft.id ? state.listings.find((l) => l.id === draft.id) : undefined;
  const fields = {
    title: draft.title,
    spaceType: draft.spaceType,
    description: draft.description,
    photos: [...draft.photos],
    pricePerMonth: draft.pricePerMonth,
    capacityBoxes: draft.capacityBoxes,
    capacityCuFt: draft.capacityBoxes * 4,
    features: [...draft.features],
    movingMethods: [...draft.movingMethods],
    availableFrom: draft.availableFrom,
    availableTo: draft.availableTo,
  };

  if (existing) {
    if (existing.hostId !== state.homeowner.id) return state;
    return {
      ...state,
      listings: state.listings.map((l) => (l.id === existing.id ? { ...l, ...fields } : l)),
    };
  }

  const hostListings = state.listings.filter((l) => l.hostId === state.homeowner.id);
  const anchor = hostListings[0];
  // Small deterministic offset so new spaces don't sit on top of each other on the map.
  const offset = 0.002 * (hostListings.length + 1);
  const listing: Listing = {
    id: draft.id ?? newListingId(state, draft.title),
    hostId: state.homeowner.id,
    ...fields,
    approxLocation: anchor
      ? { lat: anchor.approxLocation.lat + offset, lng: anchor.approxLocation.lng - offset }
      : { lat: state.campus.location.lat + offset, lng: state.campus.location.lng + offset },
    neighborhood: anchor?.neighborhood ?? state.campus.name,
    distanceMiles: anchor?.distanceMiles ?? 1,
    rating: 0,
    reviews: [],
    isActive: true,
  };
  return { ...state, listings: [...state.listings, listing] };
}

function setListingActive(state: DemoState, listingId: string, active: boolean): DemoState {
  const listing = state.listings.find((l) => l.id === listingId);
  if (!listing || listing.hostId !== state.homeowner.id || listing.isActive === active) return state;
  return {
    ...state,
    listings: state.listings.map((l) => (l.id === listingId ? { ...l, isActive: active } : l)),
  };
}

// ---------- messages and notifications ----------

function sendMessage(state: DemoState, threadId: string, body: string): DemoState {
  const text = body.trim();
  if (!text) return state;
  return {
    ...state,
    messages: [
      ...state.messages,
      {
        id: `msg-${state.messages.length + 1}`,
        threadId,
        from: state.role,
        senderId: state.role === "student" ? state.student.id : state.homeowner.id,
        body: text,
        at: state.now,
      },
    ],
  };
}

function markNotificationsRead(state: DemoState, role: Role): DemoState {
  if (!state.notifications.some((n) => n.role === role && !n.read)) return state;
  return {
    ...state,
    notifications: state.notifications.map((n) => (n.role === role && !n.read ? { ...n, read: true } : n)),
  };
}
