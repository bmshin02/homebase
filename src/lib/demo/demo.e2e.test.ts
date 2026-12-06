/**
 * End to end: the guided demo steps (#13) played through the real reducer and
 * selectors (#12) on the seed data (#6), the way a presenter would on Demo Day.
 */
import { describe, expect, it } from "vitest";
import { currentStep, stepsFor } from "./demoScript";
import { demoReducer, newListingId, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { DemoActions, DemoState, Role } from "./types";

/** A synchronous stand-in for <DemoProvider>: same reducer, same action semantics. */
function createHarness() {
  let state: DemoState = createSeedState();
  const apply = (action: DemoAction) => {
    state = demoReducer(state, action);
  };
  const actions: DemoActions = {
    setRole: (role) => apply({ type: "setRole", role }),
    signIn: (role) => apply({ type: "signIn", role }),
    signOut: () => apply({ type: "signOut" }),
    setNeeds: (patch) => apply({ type: "setNeeds", patch }),
    requestBooking: (listingId) => {
      const before = state.activeBookingId;
      apply({ type: "requestBooking", listingId });
      return state.activeBookingId !== before ? (state.activeBookingId ?? "") : "";
    },
    acceptRequest: (bookingId) => apply({ type: "acceptRequest", bookingId }),
    declineRequest: (bookingId) => apply({ type: "declineRequest", bookingId }),
    signContract: (bookingId, signerName, signerRole) => apply({ type: "signContract", bookingId, signerName, signerRole }),
    pay: (bookingId) => apply({ type: "pay", bookingId }),
    scanBox: (boxId, stage) => apply({ type: "scanBox", boxId, stage }),
    addEvidence: (boxId, photo) => apply({ type: "addEvidence", boxId, photo }),
    submitCheckIn: (bookingId) => apply({ type: "submitCheckIn", bookingId }),
    scheduleMoveIn: (bookingId, at) => apply({ type: "scheduleMoveIn", bookingId, at }),
    scheduleRetrieval: (bookingId, at) => apply({ type: "scheduleRetrieval", bookingId, at }),
    completeRetrieval: (bookingId) => apply({ type: "completeRetrieval", bookingId }),
    advanceTo: (milestone) => apply({ type: "advanceTo", milestone }),
    simulateIssue: (incidentType, bookingId) => apply({ type: "simulateIssue", incidentType, bookingId }),
    cancelBooking: (bookingId, reason) => apply({ type: "cancelBooking", bookingId, reason }),
    resolveIssue: (incidentId, resolution) => apply({ type: "resolveIssue", incidentId, resolution }),
    upsertListing: (draft) => {
      const id = draft.id ?? newListingId(state, draft.title);
      apply({ type: "upsertListing", draft });
      return id;
    },
    setListingActive: (listingId, active) => apply({ type: "setListingActive", listingId, active }),
    sendMessage: (threadId, body) => apply({ type: "sendMessage", threadId, body }),
    markNotificationsRead: (role) => apply({ type: "markNotificationsRead", role }),
    reset: () => apply({ type: "reset" }),
  };
  return { actions, get state() { return state; } };
}

/** Plays a step's "Do it for me" and checks it is then done. */
function play(h: ReturnType<typeof createHarness>, role: Role, number: number) {
  const step = stepsFor(role)[number - 1];
  step.autoplay?.(h.actions, h.state);
  expect(step.isDone(h.state), `${step.id} should be done after autoplay`).toBe(true);
}

function expectFinished(state: DemoState) {
  const booking = state.bookings.find((b) => b.id === state.activeBookingId);
  expect(booking?.id).toBe("HB-102");
  expect(booking?.status).toBe("completed");
  expect(booking?.payouts.map((p) => p.status)).toEqual(["released", "released"]);
  expect(currentStep(state, "student")).toBeNull();
  expect(currentStep(state, "homeowner")).toBeNull();
}

describe("guided demo, end to end", () => {
  it("student steps 01–06 run the whole booking", () => {
    const h = createHarness();
    expect(currentStep(h.state, "student")?.id).toBe("student-01");
    play(h, "student", 1);
    // 02 is "review matches" (no autoplay); it's done once 03 books a listing
    expect(currentStep(h.state, "student")?.id).toBe("student-02");
    play(h, "student", 3);
    for (const n of [4, 5, 6]) {
      expect(currentStep(h.state, "student")?.id).toBe(`student-0${n}`);
      play(h, "student", n);
    }
    expectFinished(h.state);
  });

  it("host steps 01–06 run the whole booking", () => {
    const h = createHarness();
    h.actions.setRole("homeowner");
    for (const n of [2, 3, 4, 5, 6]) play(h, "homeowner", n); // 01 is the earnings calculator
    expectFinished(h.state);
  });

  it("switching roles mid-story keeps one shared booking (run of show)", () => {
    const h = createHarness();
    // 0:20–1:30 student: needs, matches, book and pay
    play(h, "student", 1);
    expect(createSelectors(h.state).matches()[0]).toBeDefined();
    play(h, "student", 3);
    const hostBefore = createSelectors(h.state).homeownerOverview();

    // 1:30–2:50 switch to homeowner: inventory, 40%, then 60%
    h.actions.setRole("homeowner");
    expect(h.state.activeBookingId).toBe("HB-102");
    play(h, "homeowner", 4);
    play(h, "homeowner", 5);
    const midpoint = createSelectors(h.state).homeownerOverview();
    expect(midpoint.earnings.paid).toBeGreaterThan(hostBefore.earnings.paid);
    play(h, "homeowner", 6);
    expectFinished(h.state);

    // Host earnings include HB-101 ($340) plus HB-102; HB-101 finished in the background (#25), so all is released
    const end = createSelectors(h.state).homeownerOverview().earnings;
    const hb102 = h.state.bookings.find((b) => b.id === "HB-102")!;
    expect(end.total).toBe(34000 + hb102.price.hostPayout);
    expect(end.paid).toBe(34000 + hb102.price.hostPayout);

    // Student view agrees: same booking, finished, nothing left in storage
    h.actions.setRole("student");
    const student = createSelectors(h.state);
    expect(student.activeBooking()?.status).toBe("completed");
    expect(student.studentOverview()).toMatchObject({ activeBookings: 0, storedBoxes: 0 });

    // Reset returns to the sample state
    h.actions.reset();
    expect(h.state).toEqual(createSeedState());
  });

  it("a missing box holds the final 60% until it is resolved", () => {
    const h = createHarness();
    for (const n of [1, 3, 4, 5]) play(h, "student", n);
    h.actions.simulateIssue("missing_box");
    h.actions.advanceTo("final_payout");
    const held = h.state.bookings.find((b) => b.id === "HB-102")!;
    expect(held.payouts[1].status).toBe("held");
    expect(currentStep(h.state, "student")?.id).toBe("student-06");

    const incident = h.state.incidents.find((i) => i.status === "open")!;
    h.actions.resolveIssue(incident.id, "Box found on the shelf; photo added.");
    expectFinished(h.state);
  });
});
