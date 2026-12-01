/**
 * Contract additions for P2 and the quick fixes: custom boxes, who cancelled, declinedAt,
 * message senders, issues on a chosen booking, and the new selectors.
 */
import { describe, expect, it } from "vitest";
import { estimateSpace } from "./engine/calculator";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { DemoState } from "./types";

function run(...actions: DemoAction[]): DemoState {
  return actions.reduce(demoReducer, createSeedState());
}

describe("custom boxes", () => {
  it("adds measured boxes to the estimate", () => {
    const base = createSeedState().needs;
    const without = estimateSpace({ ...base, boxes: { small: 0, medium: 0, large: 0 }, largeItems: {} });
    const withCustom = estimateSpace({
      ...base,
      boxes: { small: 0, medium: 0, large: 0 },
      largeItems: {},
      customBoxes: [{ label: "Guitar case", lengthIn: 48, widthIn: 18, heightIn: 6, count: 1 }, { lengthIn: 12, widthIn: 12, heightIn: 12, count: 2 }],
    });
    expect(without.itemsCuFt).toBe(0);
    expect(withCustom.itemsCuFt).toBe(5); // 3 + 2
    expect(withCustom.boxEquivalents).toBe(2);
  });

  it("ignores bad dimensions", () => {
    const base = createSeedState().needs;
    const e = estimateSpace({
      ...base,
      boxes: { small: 0, medium: 0, large: 0 },
      largeItems: {},
      customBoxes: [{ lengthIn: -12, widthIn: 12, heightIn: 12, count: 3 }],
    });
    expect(e.itemsCuFt).toBe(0);
  });
});

describe("declines and cancellations", () => {
  it("records declinedAt", () => {
    const s = run({ type: "requestBooking", listingId: "oakwood-garage" }, { type: "declineRequest", bookingId: "HB-102" });
    const b = s.bookings.find((x) => x.id === "HB-102")!;
    expect(b.status).toBe("declined");
    expect(b.declinedAt).toBe(s.now);
  });

  it("cancelBooking records who cancelled", () => {
    const s = run(
      { type: "requestBooking", listingId: "oakwood-garage" },
      { type: "acceptRequest", bookingId: "HB-102" },
      { type: "cancelBooking", bookingId: "HB-102", reason: "Plans changed" },
    );
    const b = s.bookings.find((x) => x.id === "HB-102")!;
    expect(b).toMatchObject({ status: "cancelled", cancelReason: "Plans changed", cancelledBy: "student" });
  });
});

describe("messages", () => {
  it("records the sender's person id", () => {
    const s = run({ type: "setRole", role: "homeowner" }, { type: "sendMessage", threadId: "HB-101", body: "See you Monday" });
    expect(s.messages.at(-2)).toMatchObject({ from: "homeowner", senderId: "host-demo" }); // at(-1) is Jordan's auto-reply (#28)
  });

  it("seed thread messages name Jordan and Maria", () => {
    const thread = createSelectors(createSeedState()).messages("HB-101");
    expect(thread.map((m) => m.senderId)).toEqual(["student-jordan", "host-demo", "host-demo", "student-jordan"]);
  });

  it("threads: the host sees HB-101 and support; the student only support until booking", () => {
    const sel = createSelectors(createSeedState());
    expect(sel.threads("homeowner").map((t) => t.id).sort()).toEqual(["HB-101", "support-homeowner"]);
    expect(sel.threads("student").map((t) => t.id)).toEqual(["support-student"]);
    expect(sel.threads("homeowner").find((t) => t.id === "HB-101")?.title).toContain("Jordan");
  });
});

describe("issues on a chosen booking", () => {
  it("simulateIssue can target a booking other than the active one", () => {
    const s = run({ type: "simulateIssue", incidentType: "overdue_checkin", bookingId: "HB-101" });
    expect(s.incidents).toHaveLength(1);
    expect(s.incidents[0].bookingId).toBe("HB-101");
  });
});

describe("selectors: milestones and offers", () => {
  it("milestones are empty times before a booking exists", () => {
    const m = createSelectors(createSeedState()).milestones();
    expect(m.map((x) => x.milestone)).toEqual(["acceptance", "signing", "move_in", "midpoint", "retrieval", "final_payout"]);
    expect(m.every((x) => x.at === null && !x.reached)).toBe(true);
  });

  it("milestones track the active booking", () => {
    const s = run(
      { type: "requestBooking", listingId: "oakwood-garage" },
      { type: "advanceTo", milestone: "midpoint" },
    );
    const m = createSelectors(s).milestones();
    expect(m.filter((x) => x.reached).map((x) => x.milestone)).toEqual(["acceptance", "signing", "move_in", "midpoint"]);
    expect(m.every((x) => x.at !== null)).toBe(true);
    const times = m.map((x) => x.at!);
    expect([...times].sort()).toEqual(times);
  });

  it("offers by placement", () => {
    const sel = createSelectors(createSeedState());
    expect(sel.offers("student_overview")).toHaveLength(1);
    expect(sel.offers("booking_confirmation")).toHaveLength(1);
    expect(sel.offers("student_overview")[0].sponsored).toBe(true);
  });
});
