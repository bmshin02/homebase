import { describe, expect, it } from "vitest";
import { CHECK_IN_WINDOW_HOURS, DISPUTE_WINDOW_HOURS, HOST_RESPONSE_HOURS } from "../config";
import type {
  Booking,
  BookingEvent,
  BookingStatus,
  Listing,
  Person,
  PriceBreakdown,
  SpaceEstimate,
  StorageNeeds,
} from "../types";
import {
  canTransition,
  createBooking,
  createBoxes,
  nextBookingId,
  percentElapsed,
  transition,
} from "./booking";
import { addHours, hoursBetween } from "./dates";

// ---------- fixtures ----------

const listing: Listing = {
  id: "listing-oakwood",
  hostId: "host-maya",
  title: "Oakwood Garage",
  spaceType: "garage",
  description: "Clean, dry garage bay.",
  photos: [],
  approxLocation: { lat: 33.65, lng: -117.83 },
  neighborhood: "Turtle Rock",
  distanceMiles: 1.2,
  pricePerMonth: 8000,
  capacityBoxes: 40,
  capacityCuFt: 200,
  features: ["indoor", "enclosed"],
  movingMethods: ["self_dropoff", "host_pickup"],
  availableFrom: "2027-06-01",
  availableTo: "2027-09-30",
  rating: 4.8,
  reviews: [],
  isActive: true,
};

const student: Person = {
  id: "student-alex",
  role: "student",
  firstName: "Alex",
  avatar: "/avatars/alex.png",
  school: "UC Irvine",
  verified: true,
  memberSince: "2026-09-01",
};

const needs: StorageNeeds = {
  boxes: { small: 1, medium: 2, large: 0 },
  largeItems: { suitcase: 1, bike: 1 },
  startDate: "2027-06-15",
  endDate: "2027-09-15",
  movingMethod: "self_dropoff",
};

const estimate: SpaceEstimate = {
  itemsCuFt: 26.3,
  requiredCuFt: 31.56,
  boxEquivalents: 9,
  sizeCategory: "small_closet",
  days: 92,
  months: 3.07,
};

const price: PriceBreakdown = {
  months: 3.07,
  storage: 24560,
  moving: 0,
  commission: 2947,
  total: 27507,
  hostPayout: 24560,
};

const T0 = "2027-05-01T17:00:00.000Z";

function newBooking(overrides: Partial<{ id: string; now: string; needs: StorageNeeds }> = {}): Booking {
  return createBooking({
    id: overrides.id ?? "HB-102",
    listing,
    student,
    needs: overrides.needs ?? needs,
    estimate,
    price,
    now: overrides.now ?? T0,
  });
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Applies an event to a frozen copy and checks the input was not changed. */
function apply(booking: Booking, event: BookingEvent, now: string): Booking {
  const before = structuredClone(booking);
  const frozen = deepFreeze(structuredClone(booking));
  const next = transition(frozen, event, now);
  expect(frozen).toEqual(before);
  expect(next).not.toBe(frozen);
  return next;
}

const ALL_STATUSES: BookingStatus[] = [
  "requested",
  "accepted",
  "declined",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
  "cancelled",
];

const ALL_EVENTS: BookingEvent[] = [
  { type: "accept" },
  { type: "decline" },
  { type: "sign", signerName: "Alex" },
  { type: "pay" },
  { type: "move_in" },
  { type: "check_in" },
  { type: "schedule_retrieval", at: "2027-09-14T17:00:00.000Z" },
  { type: "retrieve" },
  { type: "close_dispute_window" },
  { type: "cancel", reason: "Plans changed" },
];

const VALID: Record<BookingEvent["type"], BookingStatus[]> = {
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

// ---------- tests ----------

describe("createBooking", () => {
  it("starts a requested booking with deadlines from config", () => {
    const booking = newBooking();
    expect(booking).toMatchObject({
      id: "HB-102",
      listingId: "listing-oakwood",
      studentId: "student-alex",
      hostId: "host-maya",
      startDate: "2027-06-15",
      endDate: "2027-09-15",
      status: "requested",
      requestedAt: T0,
      midpointAt: "2027-07-31T00:00:00.000Z",
      boxes: [],
      payouts: [],
    });
    expect(booking.estimate).toEqual(estimate);
    expect(booking.price).toEqual(price);
    expect(booking.timeline).toEqual([{ id: "HB-102-ev-1", type: "request", at: T0, actor: "student" }]);
  });

  it("gives the host 18 hours to respond and 48 hours after the midpoint to check in", () => {
    const booking = newBooking();
    expect(HOST_RESPONSE_HOURS).toBe(18);
    expect(CHECK_IN_WINDOW_HOURS).toBe(48);
    expect(hoursBetween(booking.requestedAt, booking.respondBy)).toBe(18);
    expect(hoursBetween(booking.midpointAt, booking.checkInDueAt)).toBe(48);
    expect(booking.respondBy).toBe("2027-05-02T11:00:00.000Z");
    expect(booking.checkInDueAt).toBe("2027-08-02T00:00:00.000Z");
  });

  it("copies needs instead of sharing them", () => {
    const input = structuredClone(needs);
    const booking = newBooking({ needs: input });
    expect(booking.needs).toEqual(needs);
    expect(booking.needs).not.toBe(input);
    expect(booking.needs.boxes).not.toBe(input.boxes);
    expect(booking.needs.largeItems).not.toBe(input.largeItems);
    input.boxes.small = 99;
    expect(booking.needs.boxes.small).toBe(1);
  });
});

describe("nextBookingId", () => {
  it("starts at HB-101", () => {
    expect(nextBookingId([])).toBe("HB-101");
  });

  it("goes one past the highest id", () => {
    const bookings = [newBooking({ id: "HB-101" }), newBooking({ id: "HB-105" }), newBooking({ id: "HB-103" })];
    expect(nextBookingId(bookings)).toBe("HB-106");
  });

  it("ignores ids that are not HB-<n>", () => {
    expect(nextBookingId([newBooking({ id: "demo-1" })])).toBe("HB-101");
  });
});

describe("transition", () => {
  it("lets an older unpaid booking collect the missing homeowner signature before payment", () => {
    const legacy = { ...newBooking(), status: "signed" as const, signedBy: "Alex", signedAt: T0 };
    expect(canTransition(legacy, { type: "pay" }, T0)).toBe(false);
    const hostSign = { type: "sign", signerRole: "homeowner", signerName: " Maya " } as const;
    const signed = transition(legacy, hostSign, T0);
    expect(signed).toMatchObject({ signedBy: "Alex", hostSignedBy: "Maya", hostSignedAt: T0 });
    expect(canTransition(signed, hostSign, T0)).toBe(false);
    expect(canTransition(signed, { type: "pay" }, T0)).toBe(true);
  });

  it("runs the happy path from requested to completed without mutating its input", () => {
    const tAccept = "2027-05-02T09:00:00.000Z";
    const tSign = "2027-05-03T10:00:00.000Z";
    const tPay = "2027-05-03T10:05:00.000Z";
    const tMoveIn = "2027-06-15T18:00:00.000Z";
    const tCheckIn = "2027-07-31T15:00:00.000Z";
    const tRetrievalSlot = "2027-09-14T17:00:00.000Z";
    const tSchedule = "2027-09-01T12:00:00.000Z";
    const tRetrieve = "2027-09-14T17:30:00.000Z";
    const tClose = addHours(tRetrieve, DISPUTE_WINDOW_HOURS);

    let b = newBooking();

    b = apply(b, { type: "accept" }, tAccept);
    expect(b.status).toBe("accepted");
    expect(b.acceptedAt).toBe(tAccept);

    b = apply(b, { type: "sign", signerName: "Maya", signerRole: "homeowner" }, tSign);
    expect(canTransition(b, { type: "pay" }, tPay)).toBe(false);
    b = apply(b, { type: "sign", signerName: "Alex Rivera" }, tSign);
    expect(b.status).toBe("signed");
    expect(b.signedBy).toBe("Alex Rivera");
    expect(b.signedAt).toBe(tSign);

    b = apply(b, { type: "pay" }, tPay);
    expect(b.status).toBe("paid");
    expect(b.paidAt).toBe(tPay);
    expect(b.boxes).toHaveLength(5);
    expect(b.boxes.every((box) => box.status === "packed")).toBe(true);
    expect(b.payouts).toEqual([]); // payouts are added by payouts.ts, not here

    b = apply(b, { type: "move_in" }, tMoveIn);
    expect(b.status).toBe("moved_in");
    expect(b.movedInAt).toBe(tMoveIn);
    expect(b.boxes.every((box) => box.status === "stored")).toBe(true);

    b = apply(b, { type: "check_in" }, tCheckIn);
    expect(b.status).toBe("midpoint_checked");
    expect(b.checkedInAt).toBe(tCheckIn);

    b = apply(b, { type: "schedule_retrieval", at: tRetrievalSlot }, tSchedule);
    expect(b.status).toBe("midpoint_checked");
    expect(b.retrievalAt).toBe(tRetrievalSlot);

    b = apply(b, { type: "retrieve" }, tRetrieve);
    expect(b.status).toBe("retrieved");
    expect(b.retrievedAt).toBe(tRetrieve);
    expect(b.disputeWindowEndsAt).toBe("2027-09-16T17:30:00.000Z");
    expect(b.boxes.every((box) => box.status === "returned")).toBe(true);

    b = apply(b, { type: "close_dispute_window" }, tClose);
    expect(b.status).toBe("completed");
    expect(b.completedAt).toBe(tClose);

    // Untouched fields survive the whole lifecycle.
    expect(b.requestedAt).toBe(T0);
    expect(b.midpointAt).toBe("2027-07-31T00:00:00.000Z");
    expect(b.cancelledAt).toBeUndefined();

    expect(b.timeline.map((e) => [e.id, e.type, e.at, e.actor])).toEqual([
      ["HB-102-ev-1", "request", T0, "student"],
      ["HB-102-ev-2", "accept", tAccept, "homeowner"],
      ["HB-102-ev-3", "sign", tSign, "homeowner"],
      ["HB-102-ev-4", "sign", tSign, "student"],
      ["HB-102-ev-5", "pay", tPay, "student"],
      ["HB-102-ev-6", "move_in", tMoveIn, "student"],
      ["HB-102-ev-7", "check_in", tCheckIn, "homeowner"],
      ["HB-102-ev-8", "schedule_retrieval", tSchedule, "student"],
      ["HB-102-ev-9", "retrieve", tRetrieve, "homeowner"],
      ["HB-102-ev-10", "close_dispute_window", tClose, "system"],
    ]);
  });

  it("declines a request", () => {
    const b = apply(newBooking(), { type: "decline" }, "2027-05-01T20:00:00.000Z");
    expect(b.status).toBe("declined");
    expect(b.timeline.at(-1)).toMatchObject({ type: "decline", actor: "homeowner" });
  });

  it("cancels with a reason", () => {
    const at = "2027-05-01T20:00:00.000Z";
    const b = apply(newBooking(), { type: "cancel", reason: "Plans changed" }, at);
    expect(b.status).toBe("cancelled");
    expect(b.cancelledAt).toBe(at);
    expect(b.cancelReason).toBe("Plans changed");
    expect(b.timeline.at(-1)).toMatchObject({ type: "cancel", actor: "system", note: "Plans changed" });
  });

  it("allows scheduling retrieval before the midpoint check-in", () => {
    let b = newBooking();
    for (const event of [{ type: "accept" }, { type: "sign", signerName: "Maya", signerRole: "homeowner" }, { type: "sign", signerName: "Alex" }, { type: "pay" }, { type: "move_in" }] as BookingEvent[]) {
      b = transition(b, event, T0);
    }
    b = apply(b, { type: "schedule_retrieval", at: "2027-09-14T17:00:00.000Z" }, T0);
    expect(b.status).toBe("moved_in");
    expect(b.retrievalAt).toBe("2027-09-14T17:00:00.000Z");
  });

  it("allows exactly the events in the transition table, and throws for the rest", () => {
    // Far in the future, so close_dispute_window's time guard never blocks a retrieved booking.
    const now = "2030-01-01T00:00:00.000Z";
    const base = newBooking();
    for (const status of ALL_STATUSES) {
      const booking: Booking = {
        ...base,
        status,
        ...(status === "signed" ? { signedBy: "Alex", hostSignedBy: "Maya" } : {}),
        disputeWindowEndsAt: status === "retrieved" ? "2027-09-16T17:30:00.000Z" : undefined,
      };
      for (const event of ALL_EVENTS) {
        const allowed = VALID[event.type].includes(status);
        expect(canTransition(booking, event, now), `${event.type} from ${status}`).toBe(allowed);
        if (allowed) {
          expect(() => transition(booking, event, now)).not.toThrow();
        } else {
          expect(() => transition(booking, event, now)).toThrow(`Cannot ${event.type} a ${status} booking`);
        }
      }
    }
  });

  it("closes the dispute window only once it has ended", () => {
    let b = newBooking();
    const steps: BookingEvent[] = [
      { type: "accept" },
      { type: "sign", signerName: "Maya", signerRole: "homeowner" },
      { type: "sign", signerName: "Alex" },
      { type: "pay" },
      { type: "move_in" },
      { type: "check_in" },
      { type: "retrieve" },
    ];
    const tRetrieve = "2027-09-14T17:30:00.000Z";
    for (const event of steps) b = transition(b, event, tRetrieve);
    const ends = b.disputeWindowEndsAt!;
    expect(hoursBetween(tRetrieve, ends)).toBe(DISPUTE_WINDOW_HOURS);

    const justBefore = addHours(ends, -0.001);
    expect(canTransition(b, { type: "close_dispute_window" }, justBefore)).toBe(false);
    expect(() => transition(b, { type: "close_dispute_window" }, justBefore)).toThrow(
      "Cannot close_dispute_window a retrieved booking",
    );

    expect(canTransition(b, { type: "close_dispute_window" }, ends)).toBe(true);
    expect(transition(b, { type: "close_dispute_window" }, ends).status).toBe("completed");
    expect(transition(b, { type: "close_dispute_window" }, addHours(ends, 24)).status).toBe("completed");
  });
});

describe("boxes", () => {
  it("creates boxes small → large, then large items by name", () => {
    const boxes = createBoxes(newBooking(), T0);
    expect(boxes.map((b) => [b.id, b.size])).toEqual([
      ["HB-102-01", "small"],
      ["HB-102-02", "medium"],
      ["HB-102-03", "medium"],
      ["HB-102-04", "bike"],
      ["HB-102-05", "suitcase"],
    ]);
    for (const box of boxes) {
      expect(box).toMatchObject({ bookingId: "HB-102", status: "packed", photos: [] });
      expect(box.history).toEqual([{ at: T0, status: "packed" }]);
    }
  });

  it("adds custom boxes last, in order, and gives every box a barcode", () => {
    const booking = newBooking({
      needs: {
        ...needs,
        boxes: { small: 0, medium: 1, large: 0 },
        largeItems: { bike: 1 },
        customBoxes: [
          { label: "Guitar case", lengthIn: 48, widthIn: 18, heightIn: 6, count: 1 },
          { lengthIn: 12, widthIn: 12, heightIn: 12, count: 2 },
          { label: "Bad", lengthIn: -1, widthIn: 12, heightIn: 12, count: 3 },
          { label: "None", lengthIn: 10, widthIn: 10, heightIn: 10, count: 0 },
        ],
      },
    });
    const boxes = createBoxes(booking, T0);
    expect(boxes.map((b) => [b.id, b.size, b.label, b.barcode])).toEqual([
      ["HB-102-01", "medium", undefined, "HB1:HB-102-01"],
      ["HB-102-02", "bike", undefined, "HB1:HB-102-02"],
      ["HB-102-03", "custom", "Guitar case", "HB1:HB-102-03"],
      ["HB-102-04", "custom", "Custom box", "HB1:HB-102-04"],
      ["HB-102-05", "custom", "Custom box", "HB1:HB-102-05"],
    ]);
    expect(boxes.every((b) => b.status === "packed")).toBe(true);
  });

  it("attaches sample photos at move-in and midpoint check-in", () => {
    const tPay = "2027-05-03T10:05:00.000Z";
    const tMoveIn = "2027-06-15T18:00:00.000Z";
    const tCheck = "2027-07-31T12:00:00.000Z";
    let b = newBooking();
    b = transition(b, { type: "accept" }, tPay);
    b = transition(b, { type: "sign", signerName: "Maya", signerRole: "homeowner" }, tPay);
    b = transition(b, { type: "sign", signerName: "Alex" }, tPay);
    b = transition(b, { type: "pay" }, tPay);
    b = apply(b, { type: "move_in" }, tMoveIn);
    for (const box of b.boxes) expect(box.photos).toHaveLength(1);
    expect(b.boxes[0].photos[0]).toMatch(/^\/demo\/evidence\//);

    b = apply(b, { type: "check_in" }, tCheck);
    for (const box of b.boxes) {
      expect(box.status).toBe("stored");
      expect(box.photos).toHaveLength(2);
      expect(box.history.at(-1)).toMatchObject({ at: tCheck, status: "stored", stage: "midpoint" });
    }
  });

  it("marks boxes stored on move-in and returned on retrieval, keeping missing ones missing", () => {
    const tPay = "2027-05-03T10:05:00.000Z";
    const tMoveIn = "2027-06-15T18:00:00.000Z";
    const tRetrieve = "2027-09-14T17:30:00.000Z";

    let b = newBooking();
    b = transition(b, { type: "accept" }, tPay);
    b = transition(b, { type: "sign", signerName: "Maya", signerRole: "homeowner" }, tPay);
    b = transition(b, { type: "sign", signerName: "Alex" }, tPay);
    b = transition(b, { type: "pay" }, tPay);
    b = apply(b, { type: "move_in" }, tMoveIn);

    for (const box of b.boxes) {
      expect(box.status).toBe("stored");
      expect(box.history).toEqual([
        { at: tPay, status: "packed" },
        { at: tMoveIn, status: "stored", stage: "move_in" },
      ]);
    }

    // A box goes missing mid-storage (the store records this via an incident).
    b = {
      ...b,
      boxes: b.boxes.map((box) =>
        box.id === "HB-102-03"
          ? { ...box, status: "missing", history: [...box.history, { at: tRetrieve, status: "missing" }] }
          : box,
      ),
    };
    b = transition(b, { type: "check_in" }, tRetrieve);
    b = apply(b, { type: "retrieve" }, tRetrieve);

    expect(b.boxes.map((box) => box.status)).toEqual(["returned", "returned", "missing", "returned", "returned"]);
    expect(b.boxes[0].history.at(-1)).toEqual({ at: tRetrieve, status: "returned", stage: "return" });
    expect(b.boxes[2].history.at(-1)).toEqual({ at: tRetrieve, status: "missing" });
  });
});

describe("percentElapsed", () => {
  const booking = newBooking();

  it("is 50 at the midpoint of June 15 – September 15", () => {
    expect(percentElapsed(booking, booking.midpointAt)).toBe(50);
    expect(percentElapsed(booking, "2027-07-31T00:00:00.000Z")).toBe(50);
  });

  it("is 0 before the start and 100 after the end", () => {
    expect(percentElapsed(booking, "2027-06-01T00:00:00.000Z")).toBe(0);
    expect(percentElapsed(booking, "2027-06-15T00:00:00.000Z")).toBe(0);
    expect(percentElapsed(booking, "2027-09-15T00:00:00.000Z")).toBe(100);
    expect(percentElapsed(booking, "2027-10-01T00:00:00.000Z")).toBe(100);
  });
});
