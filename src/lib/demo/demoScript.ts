/**
 * Guided demo steps (issue #13): Student 01–06 and Host 01–06 from the blueprint (`plan.md` §5.5).
 *
 * Both roles act on the same shared booking (`state.activeBookingId`, "B" below), so a
 * presenter can switch roles mid-story and each checklist picks up where the booking is.
 *
 * `isDone` rules (all derived from state, nothing stored):
 * - student-01: B exists, or `state.needs` differs from the seed needs.
 * - student-02, host-01, host-02: B exists (host 01 is the earnings calculator and changes no state).
 * - student-03: B is paid or later. host-03: B is signed or later.
 * - student-04, host-04: B is moved in or later.
 * - student-05, host-05: B's midpoint (40%) payout is released.
 * - student-06, host-06: B's final (60%) payout is released.
 * "Or later" follows requested < accepted < signed < paid < moved_in < midpoint_checked <
 * retrieved < completed; a declined or cancelled B never counts as reaching any of these.
 *
 * `autoplay` ("Do it for me"):
 * - Does nothing when the step is already done, so replaying a step never repeats an action or
 *   moves the clock backwards.
 * - Works with actions applied synchronously back to back: it decides from the `state` snapshot
 *   it was given and uses the id returned by `requestBooking`, never re-reading state.
 * - When B is missing, declined or cancelled, it starts a fresh request on Oakwood Garage
 *   (the demo host's listing) and walks it forward.
 */
import { createSeedState } from "./seed";
import type { Booking, BookingStatus, DemoActions, DemoState, DemoStep, Role, StorageNeeds } from "./types";

/** The demo story's listing: Maria's Oakwood Garage. */
/** The listing the guided demo books when the visitor hasn't picked one. */
export const DEMO_LISTING_ID = "oakwood-garage";

/** What "Do it for me" enters on Student 01. */
const DEMO_NEEDS: Partial<StorageNeeds> = {
  boxes: { small: 0, medium: 6, large: 0 },
  largeItems: { suitcase: 1, mini_fridge: 1 },
  startDate: "2027-06-15",
  endDate: "2027-09-15",
  movingMethod: "self_dropoff",
};

/** Progress order of a live booking. Declined and cancelled are off the path. */
const STATUS_ORDER: readonly BookingStatus[] = [
  "requested",
  "accepted",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
];

// ---------- state helpers ----------

function activeBooking(state: DemoState): Booking | undefined {
  if (!state.activeBookingId) return undefined;
  return state.bookings.find((b) => b.id === state.activeBookingId);
}

/** Position on the happy path, or -1 for declined/cancelled. */
function rank(status: BookingStatus): number {
  return STATUS_ORDER.indexOf(status);
}

/** B exists and has reached `status` (declined/cancelled never have). */
function reached(state: DemoState, status: BookingStatus): boolean {
  const booking = activeBooking(state);
  return booking !== undefined && rank(booking.status) >= rank(status);
}

function payoutReleased(state: DemoState, milestone: "midpoint" | "final"): boolean {
  const booking = activeBooking(state);
  return booking?.payouts.some((p) => p.milestone === milestone && p.status === "released") ?? false;
}

function hasBooking(state: DemoState): boolean {
  return activeBooking(state) !== undefined;
}

/** Needs without unset optional fields or zero large-item counts, keys sorted, for comparison. */
function normalizeNeeds(needs: StorageNeeds): string {
  const largeItems = Object.fromEntries(
    Object.entries(needs.largeItems)
      .filter(([, count]) => count)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
  const normalized: Record<string, unknown> = { ...needs, largeItems };
  const sorted = Object.keys(normalized)
    .filter((key) => normalized[key] !== undefined)
    .sort()
    .map((key) => [key, sortKeys(normalized[key])]);
  return JSON.stringify(sorted);
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]);
  }
  return value;
}

const SEED_NEEDS = normalizeNeeds(createSeedState().needs);

function needsChanged(state: DemoState): boolean {
  return normalizeNeeds(state.needs) !== SEED_NEEDS;
}

// ---------- autoplay helpers ----------

/** Id and status of a live B, requesting a new one if B is missing, declined or cancelled. */
function ensureRequested(actions: DemoActions, state: DemoState): { id: string; status: BookingStatus } {
  const booking = activeBooking(state);
  if (booking && rank(booking.status) >= 0) return { id: booking.id, status: booking.status };
  return { id: actions.requestBooking(DEMO_LISTING_ID), status: "requested" };
}

/** Brings B to at least "paid": request, accept, sign (as the demo student) and pay as needed. */
function ensurePaid(actions: DemoActions, state: DemoState): string {
  const { id, status } = ensureRequested(actions, state);
  if (rank(status) < rank("accepted")) actions.acceptRequest(id);
  const booking = state.bookings.find((entry) => entry.id === id);
  if (rank(status) < rank("paid") && !booking?.hostSignedBy) {
    const hostId = booking?.hostId ?? state.listings.find(({ id }) => id === DEMO_LISTING_ID)?.hostId;
    const host = state.people.find(({ id }) => id === hostId) ?? state.homeowner;
    actions.signContract(id, host.firstName, "homeowner");
  }
  if (rank(status) < rank("signed") && !booking?.signedBy) actions.signContract(id, state.student.firstName);
  if (rank(status) < rank("paid")) actions.pay(id);
  return id;
}

// ---------- steps ----------

type StepInput = Omit<DemoStep, "id" | "role" | "number">;

function defineSteps(role: Role, prefix: string, inputs: StepInput[]): DemoStep[] {
  return inputs.map((input, i) => {
    const step: DemoStep = {
      ...input,
      id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
      role,
      number: i + 1,
    };
    const play = input.autoplay;
    if (play) {
      step.autoplay = (actions, state) => {
        if (!input.isDone(state)) play(actions, state);
      };
    }
    return step;
  });
}

const STUDENT_STEPS: DemoStep[] = defineSteps("student", "student", [
  {
    title: "Tell us what you're storing",
    description: "Set how many boxes and large items you have, your dates and how you'll get your things there.",
    href: "/student/find-storage",
    isDone: (state) => hasBooking(state) || needsChanged(state),
    autoplay: (actions) => actions.setNeeds(DEMO_NEEDS),
  },
  {
    title: "Compare HomeRobo matches",
    description: "See nearby spaces that fit your things, with the full price and moving options shown up front.",
    href: "/student/find-storage",
    isDone: hasBooking,
    // Requests the top match, so the tour can't get stuck before the search screen exists.
    autoplay: (actions, state) => {
      ensureRequested(actions, state);
    },
  },
  {
    title: "Book, sign and pay",
    description: "Request a space, see the host accept, then sign the storage agreement and pay. HomeBase holds the payment.",
    href: "/student/find-storage",
    isDone: (state) => reached(state, "paid"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
    },
  },
  {
    title: "Label boxes and move in",
    description: "Get a barcode label for every box and see the scans and photos taken at drop-off.",
    href: "/student/boxes",
    isDone: (state) => reached(state, "moved_in"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("move_in");
    },
  },
  {
    title: "Midpoint check-in",
    description: "Skip to the middle of summer, review the host's check-in and see 40% of their payout released.",
    href: "/student",
    isDone: (state) => payoutReleased(state, "midpoint"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("midpoint");
    },
  },
  {
    title: "Pick up your things",
    description: "Get your boxes back, let the dispute window close and see the final 60% paid to the host.",
    href: "/student/payments",
    isDone: (state) => payoutReleased(state, "final"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("final_payout");
    },
  },
]);

const HOST_STEPS: DemoStep[] = defineSteps("homeowner", "host", [
  {
    title: "Estimate your earnings",
    description: "Set how much space you have and a sample rate to see what you could earn this summer.",
    href: "/host",
    isDone: hasBooking,
    // The earnings calculator is read-only; "Do it for me" skips ahead to a student's request.
    autoplay: (actions, state) => {
      ensureRequested(actions, state);
    },
  },
  {
    title: "Review a booking request",
    description: "Your space is listed and a student wants it. See what they're storing, for how long and what you'll earn.",
    href: "/homeowner/bookings",
    isDone: hasBooking,
    autoplay: (actions, state) => {
      ensureRequested(actions, state);
    },
  },
  {
    title: "Accept and sign",
    description: "Accept the request and finalize the storage agreement with the student.",
    href: "/homeowner/bookings",
    isDone: (state) => reached(state, "signed"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
    },
  },
  {
    title: "Scan boxes in",
    description: "Scan each box's barcode at drop-off and add photos so everyone has the same record.",
    href: "/homeowner/inventory",
    isDone: (state) => reached(state, "moved_in"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("move_in");
    },
  },
  {
    title: "Midpoint check-in",
    description: "Confirm the boxes are safe halfway through the summer and receive 40% of your payout.",
    href: "/homeowner/inventory",
    isDone: (state) => payoutReleased(state, "midpoint"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("midpoint");
    },
  },
  {
    title: "Return boxes and get paid",
    description: "Hand the boxes back, clear the final check, receive the other 60% and relist your space.",
    href: "/homeowner/earnings",
    isDone: (state) => payoutReleased(state, "final"),
    autoplay: (actions, state) => {
      ensurePaid(actions, state);
      actions.advanceTo("final_payout");
    },
  },
]);

export function stepsFor(role: Role): DemoStep[] {
  return [...(role === "student" ? STUDENT_STEPS : HOST_STEPS)];
}

/** The first step for `role` that isn't done yet, or null when all are done. */
export function currentStep(state: DemoState, role: Role): DemoStep | null {
  return stepsFor(role).find((step) => !step.isDone(state)) ?? null;
}
