/**
 * Time controls (#25) through the reducer: background bookings follow the demo clock,
 * missed deadlines get one reminder, and the clock never runs backward.
 */
import { describe, expect, it } from "vitest";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { Booking, DemoState } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) => actions.reduce(demoReducer, start);
const booking = (state: DemoState, id: string): Booking => state.bookings.find((b) => b.id === id)!;

const REQUEST: DemoAction = { type: "requestBooking", listingId: "oakwood-garage" };
const advance = (milestone: Extract<DemoAction, { type: "advanceTo" }>["milestone"]): DemoAction => ({
  type: "advanceTo",
  milestone,
});

const RETRIEVAL_AT = "2027-06-10T18:00:00.000Z"; // HB-101's scheduled retrieval
const WINDOW_ENDS = "2027-06-12T18:00:00.000Z"; // + 48-hour dispute window

describe("background bookings follow the clock", () => {
  it("finishes HB-101 when the demo jumps to the final payout", () => {
    const s = run([REQUEST, advance("final_payout")]);
    const hb101 = booking(s, "HB-101");
    expect(hb101.status).toBe("completed");
    expect(hb101.payouts.map((p) => p.status)).toEqual(["released", "released"]);
    const earnings = createSelectors(s).homeownerOverview().earnings;
    expect(earnings.paid).toBe(earnings.total);
    expect(earnings.pending).toBe(0);
  });

  it("takes each step at its scheduled time, not the clock's", () => {
    const s = run([REQUEST, advance("move_in")]);
    expect(s.now).toBe("2027-06-15T17:00:00.000Z");
    const hb101 = booking(s, "HB-101");
    expect(hb101).toMatchObject({
      status: "completed",
      retrievedAt: RETRIEVAL_AT,
      disputeWindowEndsAt: WINDOW_ENDS,
      completedAt: WINDOW_ENDS,
    });
    const at = (type: string) => hb101.timeline.filter((e) => e.type === type).map((e) => e.at);
    expect(at("retrieve")).toEqual([RETRIEVAL_AT]);
    expect(at("close_dispute_window")).toEqual([WINDOW_ENDS]);
    expect(hb101.payouts[1]).toMatchObject({ status: "released", releasedAt: WINDOW_ENDS });
    expect(hb101.boxes.every((b) => b.status === "returned")).toBe(true);
  });

  it("stops at retrieval while the dispute window is open", () => {
    // HB-102 starts later than the seed default so its move-in lands inside HB-101's window.
    const s = run([
      { type: "setNeeds", patch: { startDate: "2027-06-11", endDate: "2027-08-11" } },
      REQUEST,
      advance("move_in"),
    ]);
    expect(s.now).toBe("2027-06-11T17:00:00.000Z");
    expect(booking(s, "HB-101")).toMatchObject({ status: "retrieved", retrievedAt: RETRIEVAL_AT });
    expect(booking(s, "HB-101").payouts[1].status).toBe("held");
  });

  it("leaves HB-101 alone while the clock is before its retrieval", () => {
    const s = run([REQUEST, advance("acceptance")]);
    expect(booking(s, "HB-101")).toEqual(booking(createSeedState(), "HB-101"));
  });

  it("keeps the 60% held while an incident is open", () => {
    const s = run([
      { type: "simulateIssue", incidentType: "missing_box", bookingId: "HB-101" },
      REQUEST,
      advance("final_payout"),
    ]);
    const hb101 = booking(s, "HB-101");
    expect(hb101.status).toBe("completed");
    expect(hb101.payouts.map((p) => p.status)).toEqual(["released", "held"]);

    const resolved = run([{ type: "resolveIssue", incidentId: "INC-1", resolution: "Found behind the shelf" }], s);
    expect(booking(resolved, "HB-101").payouts[1].status).toBe("released");
  });

  it("tells the host about HB-101's payout but not the demo student about Jordan's boxes", () => {
    const before = run([REQUEST]);
    const after = run([advance("move_in")], before);
    const added = after.notifications.slice(before.notifications.length);
    expect(added).toContainEqual(
      expect.objectContaining({ role: "homeowner", title: "60% payout released: $191.76 for HB-101", at: WINDOW_ENDS }),
    );
    expect(added.filter((n) => n.role === "student" && n.body.includes("HB-101"))).toEqual([]);
    expect(added.some((n) => n.title === "Your boxes are back")).toBe(false);
  });

  it("drops HB-101's stale tasks once it progresses", () => {
    const seed = createSeedState();
    expect(createSelectors(seed).upcomingDeadlines("homeowner").map((d) => d.bookingId)).toContain("HB-101");

    const s = run([REQUEST, advance("move_in")]);
    const sel = createSelectors(s);
    expect(sel.upcomingDeadlines().some((d) => d.bookingId === "HB-101")).toBe(false);
    expect(sel.homeownerOverview().tasks.some((t) => t.title.includes("HB-101"))).toBe(false);
  });
});

describe("deadline reminders", () => {
  // HB-102 is left unanswered; HB-103 becomes the active booking and drives the clock.
  const twoRequests = (): DemoAction[] => [REQUEST, { type: "requestBooking", listingId: "oakwood-garage" }];

  it("reminds the host once about a request left past its deadline", () => {
    let s = run(twoRequests());
    expect(s.activeBookingId).toBe("HB-103");
    s = run([advance("acceptance")], s);
    expect(s.notifications.some((n) => n.title === "Response overdue: HB-102")).toBe(false);

    s = run([advance("move_in")], s);
    const reminders = () => s.notifications.filter((n) => n.title === "Response overdue: HB-102");
    expect(reminders()).toEqual([
      expect.objectContaining({ role: "homeowner", at: booking(s, "HB-102").respondBy, read: false }),
    ]);
    expect(booking(s, "HB-102").status).toBe("requested"); // needs the host, so it never moves alone

    s = run([advance("midpoint"), advance("final_payout")], s);
    expect(reminders()).toHaveLength(1);
  });

  it("gives every notification a unique id", () => {
    const s = run([...twoRequests(), advance("final_payout")]);
    const ids = s.notifications.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("the clock", () => {
  it("never moves backward", () => {
    const end = run([REQUEST, advance("final_payout")]);
    const again = run([advance("acceptance"), advance("move_in")], end);
    expect(again.now).toBe(end.now);
    expect(again).toEqual(end);
  });

  it("still ends where stepping through each milestone does", () => {
    const jumped = run([REQUEST, advance("final_payout")]);
    const stepped = run([
      REQUEST,
      advance("acceptance"),
      advance("signing"),
      advance("move_in"),
      advance("midpoint"),
      advance("retrieval"),
      advance("final_payout"),
    ]);
    expect(jumped).toEqual(stepped);
  });
});
