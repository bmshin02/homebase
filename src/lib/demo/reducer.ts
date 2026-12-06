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
import { createBooking, canTransition, nextBookingId, transition } from "./engine/booking";
import { addEvidence as addBoxEvidence, sampleEvidence, scanBox as scanBookingBox } from "./engine/boxes";
import { estimateSpace } from "./engine/calculator";
import { addHours, isBefore, startOfDay } from "./engine/dates";
import {
  eventNotifications as bookingEventNotifications,
  payoutNotifications,
  requestNotifications,
  type NotificationInput,
  type NotificationNames,
} from "./engine/notifications";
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
import { bookingThreadReply, supportReply, supportThreadId } from "./engine/support";
import { formatDemoDate, nextScheduledStep, overdueReminders } from "./engine/time";
import type {
  Booking,
  BookingEvent,
  BookingStatus,
  DemoMilestone,
  DemoState,
  Incident,
  IncidentType,
  ISODateTime,
  Listing,
  ListingDraft,
  Message,
  PayoutMilestone,
  Role,
  ScanStage,
  StorageNeeds,
} from "./types";

export type DemoAction =
  | { type: "setRole"; role: Role }
  | { type: "setNeeds"; patch: Partial<StorageNeeds> }
  | { type: "signIn"; role: Role }
  | { type: "signOut" }
  | { type: "requestBooking"; listingId: string }
  | { type: "acceptRequest"; bookingId: string }
  | { type: "declineRequest"; bookingId: string }
  | { type: "signContract"; bookingId: string; signerName: string; signerRole?: Role }
  | { type: "pay"; bookingId: string }
  | { type: "scanBox"; boxId: string; stage: ScanStage }
  | { type: "addEvidence"; boxId: string; photo: string }
  | { type: "submitCheckIn"; bookingId: string }
  | { type: "scheduleMoveIn"; bookingId: string; at: ISODateTime }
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
    case "signIn":
      return { ...state, role: action.role, signedIn: true };
    case "signOut":
      return state.signedIn ? { ...state, signedIn: false } : state;
    case "setNeeds":
      return { ...state, needs: { ...state.needs, ...action.patch } };
    case "requestBooking":
      return requestBooking(state, action.listingId);
    case "acceptRequest":
      return applyEvent(state, action.bookingId, { type: "accept" }, state.now);
    case "declineRequest":
      return applyEvent(state, action.bookingId, { type: "decline" }, state.now);
    case "signContract":
      return applyEvent(state, action.bookingId, { type: "sign", signerName: action.signerName, signerRole: action.signerRole }, state.now);
    case "pay":
      return applyEvent(state, action.bookingId, { type: "pay" }, state.now);
    case "scanBox":
      return scanBox(state, action.boxId, action.stage);
    case "addEvidence":
      return addEvidence(state, action.boxId, action.photo);
    case "submitCheckIn": {
      const next = applyEvent(state, action.bookingId, { type: "check_in" }, state.now);
      return next === state ? state : releaseIfAllowed(next, action.bookingId, "midpoint", state.now);
    }
    case "scheduleMoveIn":
      return scheduleMoveIn(state, action.bookingId, action.at);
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
      return { ...createSeedState(), role: state.role, signedIn: state.signedIn };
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

/**
 * Moves the simulated clock to `at` if it's later; never backward. Background bookings
 * follow the clock and missed deadlines get a reminder (progressBackground).
 */
function clockTo(state: DemoState, at: ISODateTime): DemoState {
  return isBefore(state.now, at) ? progressBackground({ ...state, now: at }, at) : state;
}

/**
 * Appends notifications at `at` with deterministic ids ("notif-<n>", n = position in
 * the list). The copy comes from `engine/notifications.ts`.
 */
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
  return notify(next, state.now, ...requestNotifications(booking, namesFor(next, booking)));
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

  // "Booking cancelled" notices come from applyEvent (engine/notifications.ts, #28);
  // these add only the money: the student's refund and what the host keeps.
  const money: NotificationInput[] = [];
  if (settlement.stage !== "before_payment") {
    money.push({
      role: "student",
      title: `Refund for ${bookingId}: ${formatCents(settlement.refund)}`,
      body: settlement.summary,
      href: "/student/payments",
    });
  }
  if (settlement.hostKeeps > 0) {
    money.push({
      role: "homeowner",
      title: `You keep ${formatCents(settlement.hostKeeps)} from ${bookingId}`,
      body: "The rest of the payout is cancelled.",
      href: "/homeowner/earnings",
    });
  }
  return notify(s, now, ...money.filter((n) => concerns(s, next, n.role)));
}

/** The other party's notifications for a booking event (copy in `engine/notifications.ts`). */
function eventNotifications(state: DemoState, booking: Booking, event: BookingEvent): NotificationInput[] {
  return bookingEventNotifications(booking, event, namesFor(state, booking));
}

/** First names and place for a booking's notifications and messages. */
function namesFor(state: DemoState, booking: Booking): NotificationNames {
  return {
    student: personName(state, booking.studentId),
    host: personName(state, booking.hostId),
    place: listingTitle(state, booking.listingId),
  };
}

function personName(state: DemoState, personId: string): string {
  return [state.student, state.homeowner, ...state.people].find((p) => p.id === personId)?.firstName ?? "Guest";
}

/** Releases a payout if the payout rules allow it, and tells both parties. */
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
  const items = payoutNotifications(next, payout, namesFor(state, next)).filter((n) => concerns(state, next, n.role));
  return notify(replaceBooking(state, next), now, ...items);
}

/**
 * Whether a role's demo persona is part of `booking`: the demo student's own bookings
 * concern both roles; the demo host also hears about other students' bookings on their
 * listings. So Jordan's HB-101 never notifies the demo student.
 */
function concerns(state: DemoState, booking: Booking, role: Role): boolean {
  return booking.studentId === state.student.id || (role === "homeowner" && booking.hostId === state.homeowner.id);
}

/**
 * What happens on its own when the clock reaches `now` (#25). Every booking except the
 * active one takes the steps whose time has come (engine/time.ts), each at its scheduled
 * time, releasing payouts the rules allow. Then each missed deadline gets one reminder.
 * Notifications only go to a role whose demo persona is part of the booking (the demo
 * student's own bookings concern both roles), so Jordan's HB-101 doesn't notify the student.
 */
function progressBackground(state: DemoState, now: ISODateTime): DemoState {
  let s = state;
  for (const { id } of state.bookings) {
    if (id === state.activeBookingId) continue;
    for (let step = nextScheduledStep(findBooking(s, id)!, now); step; step = nextScheduledStep(findBooking(s, id)!, now)) {
      const booking = findBooking(s, id)!;
      if (!canTransition(booking, step.event, step.at)) break;
      const next = transition(booking, step.event, step.at);
      const items = eventNotifications(s, next, step.event).filter((n) => concerns(state, next, n.role));
      s = notify(replaceBooking(s, next), step.at, ...items);
      if (step.release) s = releaseIfAllowed(s, id, step.release, step.at);
    }
  }
  for (const booking of s.bookings) {
    for (const { at, ...reminder } of overdueReminders(booking, now)) {
      if (!concerns(state, booking, reminder.role) || s.notifications.some((n) => n.title === reminder.title)) continue;
      s = notify(s, at, reminder);
    }
  }
  return s;
}

// ---------- boxes ----------

function bookingOfBox(state: DemoState, boxId: string): Booking | undefined {
  return state.bookings.find((b) => b.boxes.some((box) => box.id === boxId));
}

/**
 * Scans a box with the engine's rules (`engine/boxes.ts`), taking a sample photo at move-in
 * and midpoint. Invalid scans leave the state unchanged. When the last box of a paid booking
 * is scanned in at move-in, the booking itself moves in.
 */
function scanBox(state: DemoState, boxId: string, stage: ScanStage): DemoState {
  const booking = bookingOfBox(state, boxId);
  if (!booking) return state;
  const index = booking.boxes.findIndex((box) => box.id === boxId);
  const photo = sampleEvidence(stage, index);
  const scanned = scanBookingBox(booking, boxId, stage, state.now, { photo, actor: state.role });
  if (scanned === booking) return state;
  const next = replaceBooking(state, scanned);
  if (stage === "move_in" && scanned.status === "paid" && scanned.boxes.every((box) => box.status === "stored")) {
    return applyEvent(next, scanned.id, { type: "move_in" }, state.now);
  }
  return next;
}

/** Sets the drop-off appointment (#33); ignored outside accepted–paid or the start–midpoint window. */
function scheduleMoveIn(state: DemoState, bookingId: string, at: ISODateTime): DemoState {
  const booking = findBooking(state, bookingId);
  if (!booking || !["accepted", "signed", "paid"].includes(booking.status)) return state;
  if (isBefore(at, startOfDay(booking.startDate)) || isBefore(booking.midpointAt, at)) return state;
  const names = namesFor(state, booking);
  return notify(replaceBooking(state, { ...booking, moveInAt: at }), state.now, {
    role: "homeowner",
    title: `Drop-off scheduled: ${booking.id}`,
    body: `${names.student} will bring their things on ${formatDemoDate(at)}.`,
    href: "/homeowner/calendar",
  });
}

/** Adds a photo to a box as the current role (no-op for an unknown box or empty path). */
function addEvidence(state: DemoState, boxId: string, photo: string): DemoState {
  const booking = bookingOfBox(state, boxId);
  if (!booking) return state;
  const next = addBoxEvidence(booking, boxId, photo, state.now, state.role);
  return next === booking ? state : replaceBooking(state, next);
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
      if (["accepted", "signed"].includes(booking().status) && !booking().hostSignedBy) {
        step({ type: "sign", signerRole: "homeowner", signerName: namesFor(s, booking()).host });
      }
      if (booking().status === "accepted") step({ type: "sign", signerName: s.student.firstName });
      return s;
    case "move_in":
      s = clockTo(s, booking().moveInAt ?? fivePm(booking().startDate));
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

/**
 * Sends a message as the current role, then adds at most one canned reply:
 * - in the role's own support thread, support answers every message (keyword-matched copy);
 * - in a booking thread the role is part of, the other party answers once per thread.
 * Replies use the same `at` as the message: `messages(threadId)` sorts stably, so a reply
 * always follows the message it answers, even if the clock hasn't moved. Ids: "msg-<n>"
 * for the message, "msg-<n+1>-auto" for the reply (the suffix tracks "once per thread").
 */
function sendMessage(state: DemoState, threadId: string, body: string): DemoState {
  const text = body.trim();
  if (!text) return state;
  const message: Message = {
    id: `msg-${state.messages.length + 1}`,
    threadId,
    from: state.role,
    senderId: state.role === "student" ? state.student.id : state.homeowner.id,
    body: text,
    at: state.now,
  };
  const messages = [...state.messages, message];
  const reply = autoReply(state, threadId, text, messages);
  return {
    ...state,
    messages: reply ? [...messages, { id: `msg-${messages.length + 1}-auto`, ...reply }] : messages,
  };
}

/** The canned reply to a message the current role just sent, or null. */
function autoReply(state: DemoState, threadId: string, text: string, messages: Message[]): Omit<Message, "id"> | null {
  const role = state.role;
  const at = state.now;
  if (threadId === supportThreadId(role)) {
    return { threadId, from: "support", body: supportReply(role, text), at };
  }
  const booking = findBooking(state, threadId);
  if (!booking) return null;
  const isParty = role === "student" ? booking.studentId === state.student.id : booking.hostId === state.homeowner.id;
  if (!isParty) return null;
  const other: Role = role === "student" ? "homeowner" : "student";
  if (messages.some((m) => m.threadId === threadId && m.from === other && m.id.endsWith("-auto"))) return null;
  const senderId = other === "student" ? booking.studentId : booking.hostId;
  const toName = personName(state, role === "student" ? booking.studentId : booking.hostId);
  return { threadId, from: other, senderId, body: bookingThreadReply(other, toName), at };
}

function markNotificationsRead(state: DemoState, role: Role): DemoState {
  if (!state.notifications.some((n) => n.role === role && !n.read)) return state;
  return {
    ...state,
    notifications: state.notifications.map((n) => (n.role === role && !n.read ? { ...n, read: true } : n)),
  };
}
