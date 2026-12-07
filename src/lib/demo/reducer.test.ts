import { describe, expect, it } from "vitest";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { Booking, DemoState } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) =>
  actions.reduce(demoReducer, start);

const booking = (state: DemoState, id = "HB-102"): Booking => {
  const found = state.bookings.find((b) => b.id === id);
  if (!found) throw new Error(`no booking ${id}`);
  return found;
};

const NEEDS: DemoAction = {
  type: "setNeeds",
  patch: { boxes: { small: 0, medium: 6, large: 0 }, largeItems: { suitcase: 1 } },
};
const REQUEST: DemoAction = { type: "requestBooking", listingId: "oakwood-garage" };

/** Every action type, with arguments that make sense after REQUEST. */
const ALL_STEPS: DemoAction[] = [
  { type: "signIn", role: "student" },
  { type: "setRole", role: "homeowner" },
  NEEDS,
  REQUEST,
  { type: "acceptRequest", bookingId: "HB-102" },
  { type: "signContract", bookingId: "HB-102", signerName: "Maria", signerRole: "homeowner" },
  { type: "signContract", bookingId: "HB-102", signerName: "Alex" },
  { type: "pay", bookingId: "HB-102" },
  { type: "scanBox", boxId: "HB-102-01", stage: "move_in" },
  { type: "addEvidence", boxId: "HB-102-01", photo: "/demo/evidence/box.svg" },
  { type: "advanceTo", milestone: "move_in" },
  { type: "submitCheckIn", bookingId: "HB-102" },
  { type: "scheduleRetrieval", bookingId: "HB-102", at: "2027-09-15T17:00:00.000Z" },
  { type: "simulateIssue", incidentType: "missing_box" },
  { type: "resolveIssue", incidentId: "INC-1", resolution: "Found on the top shelf." },
  { type: "completeRetrieval", bookingId: "HB-102" },
  { type: "advanceTo", milestone: "final_payout" },
  {
    type: "upsertListing",
    draft: {
      title: "Oakwood Side Shed",
      spaceType: "garage",
      description: "Small locked shed.",
      photos: [],
      pricePerMonth: 6000,
      capacityBoxes: 10,
      features: ["locked"],
      movingMethods: ["self_dropoff"],
      availableFrom: "2027-05-01",
      availableTo: "2027-10-01",
    },
  },
  { type: "setListingActive", listingId: "oakwood-garage", active: false },
  { type: "sendMessage", threadId: "HB-102", body: "Thanks!" },
  { type: "markNotificationsRead", role: "student" },
];

describe("demoReducer: happy path", () => {
  it("runs from setNeeds to completed with payouts and host earnings", () => {
    let s = run([NEEDS, REQUEST]);
    expect(s.activeBookingId).toBe("HB-102");
    expect(booking(s).status).toBe("requested");
    expect(booking(s).price.hostPayout).toBe(25972); // $90/mo × 3.07 months, less the homeowner fee
    expect(s.notifications.at(-1)).toMatchObject({
      role: "homeowner",
      title: "New request: 7 boxes, 92 days",
      read: false,
    });
    expect(s.notifications.at(-1)?.body).toMatch(/Respond within 18 hours/);

    s = run([{ type: "acceptRequest", bookingId: "HB-102" }], s);
    expect(booking(s).status).toBe("accepted");
    s = run([{ type: "signContract", bookingId: "HB-102", signerName: "Alex" }], s);
    expect(booking(s).status).toBe("accepted");
    expect(run([{ type: "pay", bookingId: "HB-102" }], s)).toBe(s);
    s = run([{ type: "signContract", bookingId: "HB-102", signerName: "Maria", signerRole: "homeowner" }], s);
    expect(booking(s)).toMatchObject({ status: "signed", signedBy: "Alex" });

    s = run([{ type: "pay", bookingId: "HB-102" }], s);
    expect(booking(s).status).toBe("paid");
    expect(booking(s).payouts).toEqual([
      { milestone: "midpoint", pct: 40, amount: 10389, status: "held" },
      { milestone: "final", pct: 60, amount: 15583, status: "held" },
    ]);
    expect(booking(s).boxes).toHaveLength(7);
    expect(booking(s).boxes.every((b) => b.status === "packed")).toBe(true);
    expect(createSelectors(s).homeownerOverview().earnings).toEqual({
      total: 31960 + 25972,
      paid: 12784,
      pending: 19176 + 25972,
    });

    s = run([{ type: "advanceTo", milestone: "move_in" }], s);
    expect(s.now).toBe("2027-06-15T17:00:00.000Z");
    expect(booking(s).status).toBe("moved_in");
    expect(booking(s).boxes.every((b) => b.status === "stored")).toBe(true);
    expect(createSelectors(s).studentOverview()).toMatchObject({ activeBookings: 1, storedBoxes: 7 });

    s = run([{ type: "advanceTo", milestone: "midpoint" }], s);
    expect(booking(s).status).toBe("midpoint_checked");
    expect(booking(s).payouts[0]).toMatchObject({ status: "released", releasedAt: s.now });
    expect(createSelectors(s).studentOverview().percentElapsed).toBeCloseTo(50, 0);
    // HB-101 finished in the background on its own dates (#25): its 60% is paid too
    expect(createSelectors(s).homeownerOverview().earnings.paid).toBe(31960 + 10389);

    s = run([{ type: "advanceTo", milestone: "retrieval" }], s);
    expect(booking(s).status).toBe("retrieved");
    expect(booking(s).retrievedAt).toBe("2027-09-15T17:00:00.000Z");
    expect(booking(s).boxes.every((b) => b.status === "returned")).toBe(true);

    s = run([{ type: "advanceTo", milestone: "final_payout" }], s);
    expect(s.now).toBe("2027-09-17T17:00:00.000Z");
    expect(booking(s).status).toBe("completed");
    expect(booking(s).payouts.map((p) => p.status)).toEqual(["released", "released"]);
    expect(createSelectors(s).homeownerOverview().earnings).toEqual({
      total: 31960 + 25972,
      paid: 31960 + 25972,
      pending: 0,
    });
    expect(s.notifications.at(-1)).toMatchObject({ role: "homeowner", title: "60% payout released: $155.83 for HB-102" });
  });

  it("advanceTo(final_payout) from requested ends where stepping through does", () => {
    const jumped = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "final_payout" }]);
    const stepped = run([
      NEEDS,
      REQUEST,
      { type: "advanceTo", milestone: "acceptance" },
      { type: "advanceTo", milestone: "signing" },
      { type: "advanceTo", milestone: "move_in" },
      { type: "advanceTo", milestone: "midpoint" },
      { type: "advanceTo", milestone: "retrieval" },
      { type: "advanceTo", milestone: "final_payout" },
    ]);
    expect(booking(jumped).status).toBe("completed");
    expect(booking(jumped).payouts).toEqual(booking(stepped).payouts);
    expect(booking(jumped).payouts.every((p) => p.status === "released")).toBe(true);
    expect(jumped).toEqual(stepped);
  });

  it("finishes a booking that was partly done by hand", () => {
    const s = run([
      NEEDS,
      REQUEST,
      { type: "acceptRequest", bookingId: "HB-102" },
      { type: "signContract", bookingId: "HB-102", signerName: "Maria", signerRole: "homeowner" },
      { type: "signContract", bookingId: "HB-102", signerName: "Alex" },
      { type: "advanceTo", milestone: "midpoint" },
    ]);
    expect(booking(s)).toMatchObject({ status: "midpoint_checked", signedBy: "Alex" });
    expect(booking(s).payouts.map((p) => p.status)).toEqual(["released", "held"]);
  });

  it("never moves the clock backward", () => {
    const late = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "final_payout" }]);
    expect(run([{ type: "advanceTo", milestone: "acceptance" }], late).now).toBe(late.now);
  });

  it("does nothing without an active booking, and stops on a declined one", () => {
    const seed = createSeedState();
    expect(demoReducer(seed, { type: "advanceTo", milestone: "final_payout" })).toBe(seed);
    const declined = run([REQUEST, { type: "declineRequest", bookingId: "HB-102" }]);
    expect(booking(declined).status).toBe("declined");
    const after = run([{ type: "advanceTo", milestone: "final_payout" }], declined);
    expect(booking(after)).toEqual(booking(declined));
  });

  it("moves a paid booking in once every box is scanned", () => {
    let s = run([
      NEEDS,
      REQUEST,
      { type: "acceptRequest", bookingId: "HB-102" },
      { type: "signContract", bookingId: "HB-102", signerName: "Maria", signerRole: "homeowner" },
      { type: "signContract", bookingId: "HB-102", signerName: "Alex" },
      { type: "pay", bookingId: "HB-102" },
    ]);
    const ids = booking(s).boxes.map((b) => b.id);
    for (const boxId of ids.slice(0, -1)) s = run([{ type: "scanBox", boxId, stage: "move_in" }], s);
    expect(booking(s).status).toBe("paid");
    s = run([{ type: "scanBox", boxId: ids.at(-1)!, stage: "move_in" }], s);
    expect(booking(s).status).toBe("moved_in");
    expect(booking(s).boxes[0].history.at(-1)).toMatchObject({ status: "stored", stage: "move_in" });
  });

  it("submitCheckIn releases the midpoint payout", () => {
    const s = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "move_in" }, { type: "submitCheckIn", bookingId: "HB-102" }]);
    expect(booking(s).status).toBe("midpoint_checked");
    expect(booking(s).payouts[0].status).toBe("released");
  });

  it("ignores transitions the booking doesn't allow", () => {
    const s = run([REQUEST]);
    expect(demoReducer(s, { type: "pay", bookingId: "HB-102" })).toBe(s);
    expect(demoReducer(s, { type: "acceptRequest", bookingId: "HB-999" })).toBe(s);
  });
});

describe("demoReducer: shared state", () => {
  it("setRole never changes bookings", () => {
    const s = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "midpoint" }]);
    const switched = run([{ type: "setRole", role: "homeowner" }, { type: "setRole", role: "student" }], s);
    expect(run([{ type: "setRole", role: "homeowner" }], s).bookings).toBe(s.bookings);
    expect(switched).toEqual(s);
  });

  it("reset returns the seed state after any step, keeping the role and sign-in", () => {
    let s = createSeedState();
    for (const action of ALL_STEPS) {
      s = demoReducer(s, action);
      expect(demoReducer(s, { type: "reset" })).toEqual({ ...createSeedState(), role: s.role, signedIn: s.signedIn });
    }
  });

  it("never mutates its input", () => {
    let s = createSeedState();
    for (const action of ALL_STEPS) {
      const before = structuredClone(s);
      const next = demoReducer(s, action);
      expect(s).toEqual(before);
      s = next;
    }
  });

  it("is deterministic", () => {
    expect(run(ALL_STEPS)).toEqual(run(ALL_STEPS));
    const ids = run(ALL_STEPS).notifications.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("demoReducer: issues", () => {
  it("holds the final payout while a missing box is open, and releases it on resolve", () => {
    let s = run([
      NEEDS,
      REQUEST,
      { type: "advanceTo", milestone: "retrieval" },
      { type: "simulateIssue", incidentType: "missing_box" },
    ]);
    const incident = s.incidents[0];
    expect(incident).toMatchObject({ id: "INC-1", bookingId: "HB-102", status: "open", boxId: "HB-102-07" });
    expect(booking(s).boxes.at(-1)?.status).toBe("missing");

    s = run([{ type: "advanceTo", milestone: "final_payout" }], s);
    expect(booking(s).status).toBe("completed");
    expect(booking(s).payouts[1].status).toBe("held");

    s = run([{ type: "resolveIssue", incidentId: "INC-1", resolution: "Found it in the car." }], s);
    expect(s.incidents[0]).toMatchObject({ status: "resolved", resolution: "Found it in the car." });
    expect(booking(s).boxes.at(-1)?.status).toBe("returned");
    expect(booking(s).payouts[1]).toMatchObject({ status: "released", releasedAt: s.now });
  });

  it("marks the last stored box missing while in storage, and puts it back on resolve", () => {
    let s = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "move_in" }, { type: "simulateIssue", incidentType: "missing_box" }]);
    expect(createSelectors(s).studentOverview().storedBoxes).toBe(6);
    s = run([{ type: "resolveIssue", incidentId: "INC-1", resolution: "Behind the shelf." }], s);
    expect(booking(s).boxes.at(-1)?.status).toBe("stored");
    expect(booking(s).payouts[1].status).toBe("held");
  });

  it("opens other issue types without changing boxes", () => {
    const base = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "move_in" }]);
    const s = run([{ type: "simulateIssue", incidentType: "overdue_checkin" }], base);
    expect(s.incidents[0]).toMatchObject({ type: "overdue_checkin", status: "open" });
    expect(s.incidents[0].boxId).toBeUndefined();
    expect(booking(s).boxes).toEqual(booking(base).boxes);
  });
});

describe("demoReducer: listings, messages, notifications", () => {
  const draft = {
    title: "Oakwood Side Shed",
    spaceType: "garage" as const,
    description: "Small locked shed.",
    photos: [],
    pricePerMonth: 6000,
    capacityBoxes: 10,
    features: ["locked" as const],
    movingMethods: ["self_dropoff" as const],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
  };

  it("creates and updates a listing for the demo host", () => {
    let s = run([{ type: "upsertListing", draft }]);
    const created = s.listings.at(-1)!;
    expect(created).toMatchObject({
      id: "oakwood-side-shed",
      hostId: "host-demo",
      capacityCuFt: 40,
      neighborhood: "Turtle Rock",
      rating: 0,
      reviews: [],
      isActive: true,
    });
    s = run([{ type: "upsertListing", draft: { ...draft, id: created.id, pricePerMonth: 6500 } }], s);
    expect(s.listings.filter((l) => l.id === created.id)).toEqual([{ ...created, pricePerMonth: 6500 }]);
    s = run([{ type: "upsertListing", draft }], s);
    expect(s.listings.at(-1)?.id).toBe("oakwood-side-shed-2");
  });

  it("pauses only the demo host's listings", () => {
    const s = run([{ type: "setListingActive", listingId: "willow-closet", active: true }]);
    expect(s.listings.find((l) => l.id === "willow-closet")?.isActive).toBe(true);
    const other = createSeedState();
    expect(demoReducer(other, { type: "setListingActive", listingId: "maple-indoor", active: false })).toBe(other);
  });

  it("sends messages as the current role and marks notifications read", () => {
    const s = run([{ type: "setRole", role: "homeowner" }, { type: "sendMessage", threadId: "support-homeowner", body: "Hi!" }]);
    // at(-1) is support's auto-reply (#28)
    expect(s.messages.at(-2)).toMatchObject({ threadId: "support-homeowner", from: "homeowner", body: "Hi!", at: s.now });
    const read = run([{ type: "markNotificationsRead", role: "student" }], s);
    expect(createSelectors(read).unreadNotifications("student")).toEqual([]);
    expect(createSelectors(read).unreadNotifications("homeowner")).toHaveLength(1);
  });
});
