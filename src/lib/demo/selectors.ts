/**
 * Read-only views of the demo state (issue #12). Pure: `createSelectors(state)` returns
 * functions that compute from that state only.
 */
import { DEMO_ACCOUNTS, DISPUTE_WINDOW_HOURS } from "./config";
import { currentStep, stepsFor } from "./demoScript";
import { addHours, startOfDay } from "./engine/dates";
import { percentElapsed } from "./engine/booking";
import { estimateSpace } from "./engine/calculator";
import { findMatches } from "./engine/matching";
import { hostEarnings } from "./engine/payouts";
import { priceBooking } from "./engine/pricing";
import type {
  ActionItem,
  Booking,
  BookingStatus,
  Deadline,
  DemoSelectors,
  DemoState,
  DemoMilestone,
  HomeownerOverview,
  Message,
  MilestoneInfo,
  Role,
  Thread,
  StudentOverview,
} from "./types";

/** Student bookings that count as active (agreed and not finished). */
const STUDENT_ACTIVE: ReadonlySet<BookingStatus> = new Set([
  "accepted",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
]);

/** Host bookings that count as active (paid through retrieval). */
const HOST_ACTIVE: ReadonlySet<BookingStatus> = new Set(["paid", "moved_in", "midpoint_checked", "retrieved"]);

/** Bookings whose boxes are sitting in the host's space. */
const OCCUPYING: ReadonlySet<BookingStatus> = new Set(["moved_in", "midpoint_checked"]);

const STATUS_ORDER: BookingStatus[] = [
  "requested",
  "accepted",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
];

function reached(booking: Booking, status: BookingStatus): boolean {
  const i = STATUS_ORDER.indexOf(booking.status);
  return i >= 0 && i >= STATUS_ORDER.indexOf(status);
}

const MILESTONE_LABELS: Record<DemoMilestone, string> = {
  acceptance: "Host accepts",
  signing: "Contract signed",
  move_in: "Move-in",
  midpoint: "Midpoint check-in · 40%",
  retrieval: "Retrieval",
  final_payout: "Final payout · 60%",
};

/** Actual time once reached, otherwise when advanceTo() would place it. */
function milestoneTimeline(booking: Booking | null): MilestoneInfo[] {
  const order = Object.keys(MILESTONE_LABELS) as DemoMilestone[];
  if (!booking) return order.map((m) => ({ milestone: m, label: MILESTONE_LABELS[m], at: null, reached: false }));
  const retrievalAt = booking.retrievedAt ?? booking.retrievalAt ?? addHours(startOfDay(booking.endDate), 17);
  const final = booking.payouts.find((p) => p.milestone === "final");
  const info: Record<DemoMilestone, { at: string; reached: boolean }> = {
    acceptance: { at: booking.acceptedAt ?? addHours(booking.requestedAt, 1), reached: reached(booking, "accepted") },
    signing: { at: booking.signedAt ?? booking.acceptedAt ?? addHours(booking.requestedAt, 1), reached: reached(booking, "signed") },
    move_in: { at: booking.movedInAt ?? addHours(startOfDay(booking.startDate), 17), reached: reached(booking, "moved_in") },
    midpoint: { at: booking.checkedInAt ?? booking.midpointAt, reached: reached(booking, "midpoint_checked") },
    retrieval: { at: retrievalAt, reached: reached(booking, "retrieved") },
    final_payout: {
      at: final?.releasedAt ?? booking.disputeWindowEndsAt ?? addHours(retrievalAt, DISPUTE_WINDOW_HOURS),
      reached: final?.status === "released",
    },
  };
  return order.map((m) => ({ milestone: m, label: MILESTONE_LABELS[m], ...info[m] }));
}

interface RuleItem extends ActionItem {
  bookingId: string;
  role: Role;
  /** Label in upcomingDeadlines; items without it aren't deadlines. */
  deadlineLabel?: string;
}

/** What the student should do next on one booking. */
function studentItem(booking: Booking, place: string): RuleItem | null {
  const base = { id: `${booking.id}-student-${booking.status}`, bookingId: booking.id, role: "student" as const };
  const detail = `${booking.id} · ${place}`;
  switch (booking.status) {
    case "requested":
      return { ...base, title: "Waiting for host response", detail, dueAt: booking.respondBy, href: "/student/bookings" };
    case "accepted":
      return { ...base, title: booking.signedBy ? "Waiting for homeowner signature" : "Sign your storage contract", detail, href: "/student/bookings" };
    case "signed":
      return { ...base, title: booking.hostSignedBy ? "Pay to confirm" : "Waiting for homeowner signature", detail, href: "/student/bookings" };
    case "paid":
      return { ...base, title: "Drop off your boxes", detail, href: "/student/moving" };
    case "moved_in":
      return {
        ...base,
        title: "Review midpoint report",
        detail,
        dueAt: booking.checkInDueAt,
        href: "/student/boxes",
        deadlineLabel: "Midpoint report due",
      };
    case "midpoint_checked":
      return { ...base, title: "Confirm retrieval", detail, dueAt: booking.retrievalAt, href: "/student/moving" };
    case "retrieved":
      return {
        ...base,
        title: "Report any issue before the dispute window closes",
        detail,
        dueAt: booking.disputeWindowEndsAt,
        href: "/student/boxes",
        deadlineLabel: "Dispute window closes",
      };
    default:
      return null;
  }
}

/** What the host should do next on one booking. */
function hostItem(booking: Booking, place: string): RuleItem | null {
  const base = { id: `${booking.id}-homeowner-${booking.status}`, bookingId: booking.id, role: "homeowner" as const };
  switch (booking.status) {
    case "requested":
      return {
        ...base,
        title: `Respond to request: Booking ${booking.id}`,
        detail: place,
        dueAt: booking.respondBy,
        href: "/homeowner/bookings",
        deadlineLabel: "Respond to request",
      };
    case "accepted":
    case "signed":
      return booking.hostSignedBy ? null : { ...base, title: "Sign the storage contract", detail: place, href: "/homeowner/bookings" };
    case "moved_in":
      return {
        ...base,
        title: `Required check-in: Booking ${booking.id}`,
        detail: place,
        dueAt: booking.checkInDueAt,
        href: "/homeowner/inventory",
        deadlineLabel: "Midpoint check-in due",
      };
    case "midpoint_checked":
      return {
        ...base,
        title: `Retrieval: Booking ${booking.id}`,
        detail: place,
        dueAt: booking.retrievalAt,
        href: "/homeowner/inventory",
        deadlineLabel: "Retrieval",
      };
    default:
      return null;
  }
}

function toActionItem({ id, title, detail, dueAt, href }: RuleItem): ActionItem {
  return {
    id,
    title,
    ...(detail !== undefined ? { detail } : {}),
    ...(dueAt !== undefined ? { dueAt } : {}),
    ...(href !== undefined ? { href } : {}),
  };
}

export function createSelectors(state: DemoState): DemoSelectors {
  const listingById = (id: string) => state.listings.find((l) => l.id === id);
  const bookingById = (id: string) => state.bookings.find((b) => b.id === id);
  const placeOf = (b: Booking) => listingById(b.listingId)?.title ?? "Storage space";

  const studentBookings = () => state.bookings.filter((b) => b.studentId === state.student.id);
  const hostListings = () => state.listings.filter((l) => l.hostId === state.homeowner.id);
  const hostBookings = () => {
    const ids = new Set(hostListings().map((l) => l.id));
    return state.bookings.filter((b) => ids.has(b.listingId));
  };

  const studentItems = () =>
    studentBookings()
      .map((b) => studentItem(b, placeOf(b)))
      .filter((i): i is RuleItem => i !== null);
  const hostItems = () =>
    hostBookings()
      .map((b) => hostItem(b, placeOf(b)))
      .filter((i): i is RuleItem => i !== null);

  const studentOverview = (): StudentOverview => {
    const bookings = studentBookings();
    const active = bookings.filter((b) => STUDENT_ACTIVE.has(b.status));
    const chosen = active.find((b) => b.id === state.activeBookingId) ?? active.at(-1) ?? null;
    return {
      activeBookings: active.length,
      storedBoxes: bookings.reduce((n, b) => n + b.boxes.filter((box) => box.status === "stored").length, 0),
      percentElapsed: chosen ? percentElapsed(chosen, state.now) : 0,
      activeBooking: chosen,
      activeListing: chosen ? (listingById(chosen.listingId) ?? null) : null,
      nextActions: studentItems().map(toActionItem),
    };
  };

  const homeownerOverview = (): HomeownerOverview => {
    const bookings = hostBookings();
    const capacity = hostListings()
      .filter((l) => l.isActive)
      .reduce((n, l) => n + l.capacityBoxes, 0);
    const occupied = bookings
      .filter((b) => OCCUPYING.has(b.status))
      .reduce((n, b) => n + b.estimate.boxEquivalents, 0);
    return {
      earnings: hostEarnings(bookings),
      activeBookings: bookings.filter((b) => HOST_ACTIVE.has(b.status)).length,
      occupancyPct: capacity > 0 ? Math.min(100, Math.round((100 * occupied) / capacity)) : 0,
      pendingRequests: bookings.filter((b) => b.status === "requested"),
      tasks: hostItems().map(toActionItem),
    };
  };

  const upcomingDeadlines = (role?: Role): Deadline[] => {
    const items = [
      ...(role !== "homeowner" ? studentItems() : []),
      ...(role !== "student" ? hostItems() : []),
    ];
    return items
      .filter((i): i is RuleItem & { dueAt: string; deadlineLabel: string } =>
        Boolean(i.deadlineLabel && i.dueAt && i.dueAt >= state.now),
      )
      .map((i) => ({ id: i.id, bookingId: i.bookingId, role: i.role, label: i.deadlineLabel, dueAt: i.dueAt }))
      .sort((a, b) => (a.dueAt < b.dueAt ? -1 : a.dueAt > b.dueAt ? 1 : 0));
  };

  return {
    account: (role = state.role) => {
      const account = DEMO_ACCOUNTS.find((a) => a.role === role);
      if (!account) throw new Error(`No demo account for ${role}`);
      return { ...account, person: role === "student" ? state.student : state.homeowner };
    },
    matches: () =>
      findMatches({
        listings: state.listings,
        needs: state.needs,
        estimate: estimateSpace(state.needs),
        priceFor: (l) => priceBooking(l, state.needs, state.movingOptions),
      }),
    listingById,
    bookingById,
    activeBooking: () => (state.activeBookingId ? (bookingById(state.activeBookingId) ?? null) : null),
    studentOverview,
    homeownerOverview,
    upcomingDeadlines,
    /** Newest first. */
    unreadNotifications: (role) =>
      state.notifications
        .filter((n) => n.role === role && !n.read)
        .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)),
    milestones: () =>
      milestoneTimeline(state.activeBookingId ? (bookingById(state.activeBookingId) ?? null) : null),
    offers: (placement) => state.offers.filter((o) => o.placement === placement),
    threads: (role) => threadsFor(state, role, placeOf),
    /** Oldest first. */
    messages: (threadId) => sortByAt(state.messages.filter((m) => m.threadId === threadId)),
    steps: (role) => stepsFor(role),
    currentStep: (role) => currentStep(state, role),
  };
}

function sortByAt(messages: Message[]): Message[] {
  return [...messages].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/**
 * Threads a role can see: its support thread, plus one per booking it's part of
 * (student: the demo student's bookings; homeowner: bookings on the demo host's listings).
 * Most recent activity first.
 */
function threadsFor(
  state: DemoState,
  role: Role,
  placeOf: (b: Booking) => string,
): Thread[] {
  const hostListingIds = new Set(state.listings.filter((l) => l.hostId === state.homeowner.id).map((l) => l.id));
  const mine = state.bookings.filter((b) =>
    role === "student" ? b.studentId === state.student.id : hostListingIds.has(b.listingId),
  );
  const nameOf = (id: string) =>
    [state.student, state.homeowner, ...state.people].find((p) => p.id === id)?.firstName ?? "Guest";
  const last = (threadId: string) => sortByAt(state.messages.filter((m) => m.threadId === threadId)).at(-1) ?? null;

  const threads: Thread[] = mine.map((b) => {
    const other = role === "student" ? nameOf(b.hostId) : nameOf(b.studentId);
    return { id: b.id, title: `${other} · ${placeOf(b)} · ${b.id}`, bookingId: b.id, lastMessage: last(b.id) };
  });
  const supportId = `support-${role}`;
  threads.push({ id: supportId, title: "HomeBase Support", bookingId: null, lastMessage: last(supportId) });
  return threads.sort((a, b) => {
    const ta = a.lastMessage?.at ?? "";
    const tb = b.lastMessage?.at ?? "";
    return ta < tb ? 1 : ta > tb ? -1 : 0;
  });
}
