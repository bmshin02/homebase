import { describe, expect, it } from "vitest";
import { currentStep, stepsFor } from "./demoScript";
import { createBooking, nextBookingId, transition } from "./engine/booking";
import { estimateSpace } from "./engine/calculator";
import { addHours } from "./engine/dates";
import { createPayouts, releasePayout } from "./engine/payouts";
import { priceBooking } from "./engine/pricing";
import { createSeedState } from "./seed";
import type { Booking, BookingEvent, DemoActions, DemoState, ISODateTime, Role } from "./types";

// ---------- building states with the real engine ----------

type Stage =
  | "requested"
  | "accepted"
  | "declined"
  | "signed"
  | "paid"
  | "moved_in"
  | "midpoint_checked"
  | "midpoint_released"
  | "retrieved"
  | "completed"
  | "final_released";

/** The seed with the demo student's booking (HB-102 at Oakwood Garage) taken to `stage`. */
function stateAt(stage: Stage): DemoState {
  const state = createSeedState();
  state.needs = { ...state.needs, largeItems: { suitcase: 1, mini_fridge: 1 } };
  const listing = state.listings.find((l) => l.id === "oakwood-garage")!;
  const id = nextBookingId(state.bookings);
  let now: ISODateTime = state.now;
  let booking: Booking = createBooking({
    id,
    listing,
    student: state.student,
    needs: state.needs,
    estimate: estimateSpace(state.needs),
    price: priceBooking(listing, state.needs, state.movingOptions),
    now,
  });

  const apply = (event: BookingEvent, at: ISODateTime = addHours(now, 1)) => {
    now = at;
    booking = transition(booking, event, now);
  };

  const steps: [Stage, () => void][] = [
    ["accepted", () => apply({ type: "accept" })],
    ["signed", () => {
      apply({ type: "sign", signerName: state.homeowner.firstName, signerRole: "homeowner" });
      apply({ type: "sign", signerName: state.student.firstName });
    }],
    [
      "paid",
      () => {
        apply({ type: "pay" });
        booking = { ...booking, payouts: createPayouts(booking.price) };
      },
    ],
    ["moved_in", () => apply({ type: "move_in" }, `${booking.startDate}T17:00:00.000Z`)],
    ["midpoint_checked", () => apply({ type: "check_in" }, booking.midpointAt)],
    ["midpoint_released", () => (booking = releasePayout(booking, "midpoint", now, state.incidents))],
    ["retrieved", () => apply({ type: "retrieve" }, `${booking.endDate}T17:00:00.000Z`)],
    ["completed", () => apply({ type: "close_dispute_window" }, booking.disputeWindowEndsAt!)],
    ["final_released", () => (booking = releasePayout(booking, "final", now, state.incidents))],
  ];

  if (stage === "declined") {
    apply({ type: "decline" });
  } else if (stage !== "requested") {
    for (const [name, run] of steps) {
      run();
      if (name === stage) break;
    }
  }

  expect(booking.id).toBe("HB-102");
  return { ...state, now, bookings: [...state.bookings, booking], activeBookingId: id };
}

function current(state: DemoState, role: Role): string | null {
  return currentStep(state, role)?.id ?? null;
}

function step(id: string) {
  const role: Role = id.startsWith("student") ? "student" : "homeowner";
  const found = stepsFor(role).find((s) => s.id === id);
  if (!found) throw new Error(`No step ${id}`);
  return found;
}

// ---------- recording fake actions ----------

type Call = [name: keyof DemoActions, ...args: unknown[]];

function recordingActions(): { actions: DemoActions; calls: Call[] } {
  const calls: Call[] = [];
  const record =
    (name: keyof DemoActions, result?: unknown) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
      return result;
    };
  const actions = {
    setRole: record("setRole"),
    setNeeds: record("setNeeds"),
    requestBooking: record("requestBooking", "HB-102"),
    acceptRequest: record("acceptRequest"),
    declineRequest: record("declineRequest"),
    signContract: record("signContract"),
    pay: record("pay"),
    scanBox: record("scanBox"),
    addEvidence: record("addEvidence"),
    submitCheckIn: record("submitCheckIn"),
    scheduleRetrieval: record("scheduleRetrieval"),
    completeRetrieval: record("completeRetrieval"),
    advanceTo: record("advanceTo"),
    simulateIssue: record("simulateIssue"),
    resolveIssue: record("resolveIssue"),
    upsertListing: record("upsertListing", "new-listing"),
    setListingActive: record("setListingActive"),
    sendMessage: record("sendMessage"),
    markNotificationsRead: record("markNotificationsRead"),
    reset: record("reset"),
  } as DemoActions;
  return { actions, calls };
}

function autoplayCalls(id: string, state: DemoState): Call[] {
  const { actions, calls } = recordingActions();
  step(id).autoplay?.(actions, state);
  return calls;
}

const FULL_BOOKING: Call[] = [
  ["requestBooking", "oakwood-garage"],
  ["acceptRequest", "HB-102"],
  ["signContract", "HB-102", "Maria", "homeowner"],
  ["signContract", "HB-102", "Alex"],
  ["pay", "HB-102"],
];

const FROM_ACCEPTED: Call[] = [
  ["signContract", "HB-102", "Maria", "homeowner"],
  ["signContract", "HB-102", "Alex"],
  ["pay", "HB-102"],
];

// ---------- tests ----------

describe("stepsFor", () => {
  const hrefs: Record<Role, string[]> = {
    student: ["/student/find-storage", "/student/find-storage", "/student/find-storage", "/student/boxes", "/student", "/student/payments"],
    homeowner: [
      "/host",
      "/homeowner/bookings",
      "/homeowner/bookings",
      "/homeowner/inventory",
      "/homeowner/inventory",
      "/homeowner/earnings",
    ],
  };

  it.each([
    ["student", "student"],
    ["homeowner", "host"],
  ] as const)("gives %s six numbered steps with the right ids and routes", (role, prefix) => {
    const steps = stepsFor(role);
    expect(steps).toHaveLength(6);
    expect(steps.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(steps.map((s) => s.id)).toEqual([1, 2, 3, 4, 5, 6].map((n) => `${prefix}-0${n}`));
    expect(steps.map((s) => s.href)).toEqual(hrefs[role]);
    for (const s of steps) {
      expect(s.role).toBe(role);
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
    }
  });

  it("uses unique ids across both roles", () => {
    const ids = [...stepsFor("student"), ...stepsFor("homeowner")].map((s) => s.id);
    expect(new Set(ids).size).toBe(12);
  });

  it("gives every step a Do it for me, so the guided tour never gets stuck", () => {
    for (const s of [...stepsFor("student"), ...stepsFor("homeowner")]) expect(s.autoplay, s.id).toBeTypeOf("function");
  });
});

describe("currentStep", () => {
  it.each<[string, () => DemoState, string | null, string | null]>([
    ["the seed", createSeedState, "student-01", "host-01"],
    [
      "changed needs",
      () => ({ ...createSeedState(), needs: { ...createSeedState().needs, endDate: "2027-09-01" } }),
      "student-02",
      "host-01",
    ],
    ["a requested booking", () => stateAt("requested"), "student-03", "host-03"],
    ["an accepted booking", () => stateAt("accepted"), "student-03", "host-03"],
    ["a signed booking", () => stateAt("signed"), "student-03", "host-04"],
    ["a paid booking", () => stateAt("paid"), "student-04", "host-04"],
    ["a moved-in booking", () => stateAt("moved_in"), "student-05", "host-05"],
    ["a checked-in booking before the 40% is released", () => stateAt("midpoint_checked"), "student-05", "host-05"],
    ["a booking with the 40% released", () => stateAt("midpoint_released"), "student-06", "host-06"],
    ["a retrieved booking", () => stateAt("retrieved"), "student-06", "host-06"],
    ["a completed booking before the 60% is released", () => stateAt("completed"), "student-06", "host-06"],
    ["a booking with both payouts released", () => stateAt("final_released"), null, null],
  ])("for %s", (_label, build, student, host) => {
    const state = build();
    expect(current(state, "student")).toBe(student);
    expect(current(state, "homeowner")).toBe(host);
  });

  it("treats needs that only differ in key order or zero counts as unchanged", () => {
    const state = createSeedState();
    const { startDate, endDate, movingMethod, boxes, largeItems } = state.needs;
    state.needs = { movingMethod, endDate, startDate, largeItems: { ...largeItems, bike: 0 }, boxes };
    expect(current(state, "student")).toBe("student-01");
  });

  it("ignores bookings that aren't the active one", () => {
    const state = stateAt("final_released");
    expect(current({ ...state, activeBookingId: null }, "homeowner")).toBe("host-01");
  });

  it("counts a declined booking as not booked, signed or moved in", () => {
    const state = stateAt("declined");
    expect(current(state, "student")).toBe("student-03");
    expect(current(state, "homeowner")).toBe("host-03");
    for (const id of ["student-03", "student-04", "student-05", "student-06", "host-03", "host-04", "host-05", "host-06"]) {
      expect(step(id).isDone(state)).toBe(false);
    }
  });
});

describe("autoplay", () => {
  it("fills in the demo needs on Student 01", () => {
    expect(autoplayCalls("student-01", createSeedState())).toEqual([
      [
        "setNeeds",
        {
          boxes: { small: 0, medium: 6, large: 0 },
          largeItems: { suitcase: 1, mini_fridge: 1 },
          startDate: "2027-06-15",
          endDate: "2027-09-15",
          movingMethod: "self_dropoff",
        },
      ],
    ]);
  });

  describe("from the seed state", () => {
    const seed = createSeedState();
    it.each<[string, Call[]]>([
      ["student-03", FULL_BOOKING],
      ["student-04", [...FULL_BOOKING, ["advanceTo", "move_in"]]],
      ["student-05", [...FULL_BOOKING, ["advanceTo", "midpoint"]]],
      ["student-06", [...FULL_BOOKING, ["advanceTo", "final_payout"]]],
      ["student-02", [["requestBooking", "oakwood-garage"]]],
      ["host-01", [["requestBooking", "oakwood-garage"]]],
      ["host-02", [["requestBooking", "oakwood-garage"]]],
      ["host-03", FULL_BOOKING],
      ["host-04", [...FULL_BOOKING, ["advanceTo", "move_in"]]],
      ["host-05", [...FULL_BOOKING, ["advanceTo", "midpoint"]]],
      ["host-06", [...FULL_BOOKING, ["advanceTo", "final_payout"]]],
    ])("%s", (id, expected) => {
      expect(autoplayCalls(id, seed)).toEqual(expected);
    });
  });

  describe("when the booking is already accepted", () => {
    const accepted = stateAt("accepted");
    it.each<[string, Call[]]>([
      ["student-01", []],
      ["student-03", FROM_ACCEPTED],
      ["student-04", [...FROM_ACCEPTED, ["advanceTo", "move_in"]]],
      ["student-05", [...FROM_ACCEPTED, ["advanceTo", "midpoint"]]],
      ["student-06", [...FROM_ACCEPTED, ["advanceTo", "final_payout"]]],
      ["host-02", []],
      ["host-03", FROM_ACCEPTED],
      ["host-04", [...FROM_ACCEPTED, ["advanceTo", "move_in"]]],
      ["host-05", [...FROM_ACCEPTED, ["advanceTo", "midpoint"]]],
      ["host-06", [...FROM_ACCEPTED, ["advanceTo", "final_payout"]]],
    ])("%s", (id, expected) => {
      expect(autoplayCalls(id, accepted)).toEqual(expected);
    });
  });

  it("starts from a paid booking with only the clock jump", () => {
    expect(autoplayCalls("student-05", stateAt("paid"))).toEqual([["advanceTo", "midpoint"]]);
  });

  it("does nothing for a step that's already done", () => {
    const done = stateAt("final_released");
    for (const s of [...stepsFor("student"), ...stepsFor("homeowner")]) {
      expect(autoplayCalls(s.id, done)).toEqual([]);
    }
  });

  it("requests a fresh booking when the active one was declined", () => {
    expect(autoplayCalls("host-03", stateAt("declined"))).toEqual(FULL_BOOKING);
  });
});
