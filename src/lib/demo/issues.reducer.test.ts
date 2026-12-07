/**
 * Simulated issues, cancellations and refunds (#26), played through the reducer on the seed.
 *
 * The story booking HB-102 (Oakwood Garage, 6 medium boxes + suitcase, self drop-off):
 * storage $276.30 + commission $33.16 = $298.40, Jun 15 – Sep 15 (92 days), 40% = $110.52.
 * Seed HB-101 earns the demo host $340 total, $136 paid.
 */
import { describe, expect, it } from "vitest";
import { HOST_CANCEL_REASON, openIncidents } from "./engine/incidents";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { Booking, DemoState } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) => actions.reduce(demoReducer, start);

const hb102 = (state: DemoState): Booking => state.bookings.find((b) => b.id === "HB-102")!;
const earnings = (state: DemoState) => createSelectors(state).homeownerOverview().earnings;

const NEEDS: DemoAction = {
  type: "setNeeds",
  patch: { boxes: { small: 0, medium: 6, large: 0 }, largeItems: { suitcase: 1 } },
};
const REQUEST: DemoAction = { type: "requestBooking", listingId: "oakwood-garage" };
const CANCEL: DemoAction = { type: "cancelBooking", bookingId: "HB-102", reason: "Plans changed" };
const advance = (milestone: Extract<DemoAction, { type: "advanceTo" }>["milestone"]): DemoAction => ({
  type: "advanceTo",
  milestone,
});
const issue = (incidentType: "missing_box" | "overdue_checkin" | "cancellation", bookingId?: string): DemoAction => ({
  type: "simulateIssue",
  incidentType,
  bookingId,
});
const resolve = (incidentId: string, resolution = "Sorted out."): DemoAction => ({
  type: "resolveIssue",
  incidentId,
  resolution,
});

/** The story booking at `milestone`. */
const at = (milestone?: Parameters<typeof advance>[0]) => run([NEEDS, REQUEST, ...(milestone ? [advance(milestone)] : [])]);

describe("cancelBooking: refund policy", () => {
  it("before payment: cancels, no refund and no payouts", () => {
    for (const s0 of [at(), at("acceptance"), at("signing")]) {
      const s = run([CANCEL], s0);
      expect(hb102(s)).toMatchObject({ status: "cancelled", cancelledBy: "student", payouts: [] });
      expect(hb102(s).refund).toBeUndefined();
      expect(earnings(s)).toEqual(earnings(s0));
    }
  });

  it("paid, before move-in: refunds everything, commission included; both payouts cancelled", () => {
    const s0 = run([{ type: "pay", bookingId: "HB-102" }], at("signing"));
    expect(hb102(s0).status).toBe("paid");
    const s = run([CANCEL], s0);
    const b = hb102(s);
    expect(b.refund).toMatchObject({ amount: 29840, at: s.now });
    expect(b.refund?.reason).toMatch(/Full refund of \$298\.40/);
    expect(b.payouts.map((p) => p.status)).toEqual(["cancelled", "cancelled"]);
    expect(earnings(s)).toEqual({ total: 31960, paid: 12784, pending: 19176 });
  });

  it("in storage before the check-in: refunds the unused days, host is paid for the days used", () => {
    const moved = at("move_in");
    const s = run([CANCEL], { ...moved, now: "2027-07-10T17:00:00.000Z" }); // 25 of 92 days used
    const b = hb102(s);
    // The homeowner earns 25 days of net storage. Both fees are prorated.
    expect(b.refund?.amount).toBe(21731);
    expect(b.payouts).toEqual([
      { milestone: "midpoint", pct: 40, amount: 7057, status: "released", releasedAt: s.now },
      { milestone: "final", pct: 60, amount: 15583, status: "cancelled" },
    ]);
    expect(b.timeline.at(-1)).toMatchObject({ type: "payout_released", note: "$70.57 kept by the host after cancellation" });
    // HB-101 finished in the background on Jun 12 (#25), so its $340 is fully paid
    expect(earnings(s)).toEqual({ total: 31960 + 7057, paid: 31960 + 7057, pending: 0 });
  });

  it("in storage past the midpoint without a check-in: host is capped at the 40%", () => {
    const s = run([CANCEL], { ...at("move_in"), now: "2027-08-20T17:00:00.000Z" });
    expect(hb102(s).payouts[0]).toMatchObject({ amount: 10389, status: "released" });
    expect(hb102(s).payouts[1].status).toBe("cancelled");
  });

  it("after the midpoint check-in: the 40% stays with the host, the rest minus fees used is refunded", () => {
    const s0 = at("midpoint");
    const released = hb102(s0).payouts[0];
    const s = run([CANCEL], s0);
    const b = hb102(s);
    // Half the storage term was used, so HomeBase keeps half of both fees.
    expect(b.refund?.amount).toBe(29840 - 10389 - 1934);
    expect(b.payouts[0]).toEqual(released);
    expect(b.payouts[1].status).toBe("cancelled");
    expect(earnings(s)).toEqual({ total: 31960 + 10389, paid: 31960 + 10389, pending: 0 });
  });

  it("frees the space and notifies both roles", () => {
    const s0 = at("move_in");
    const s = run([CANCEL], s0);
    const sel = createSelectors(s);
    expect(sel.homeownerOverview().activeBookings).toBe(createSelectors(s0).homeownerOverview().activeBookings - 1);
    expect(sel.studentOverview().storedBoxes).toBe(0);
    const titles = s.notifications.slice(s0.notifications.length).map((n) => `${n.role}: ${n.title}`);
    expect(titles).toEqual(["homeowner: Booking cancelled: HB-102", "student: Refund for HB-102: $298.40"]);
  });

  it("does nothing for bookings that can't be cancelled", () => {
    const done = at("final_payout");
    expect(run([CANCEL], done)).toBe(done);
    const seed = createSeedState();
    expect(run([CANCEL], seed)).toBe(seed);
  });
});

describe("simulateIssue: cancellation", () => {
  it("the host cancels, the refund policy applies, and resolving closes it", () => {
    let s = run([issue("cancellation")], at("midpoint"));
    const b = hb102(s);
    expect(b).toMatchObject({ status: "cancelled", cancelledBy: "homeowner", cancelReason: HOST_CANCEL_REASON });
    expect(b.refund?.amount).toBe(17517);
    expect(s.incidents).toHaveLength(1);
    expect(s.incidents[0]).toMatchObject({ id: "INC-1", type: "cancellation", status: "open" });
    expect(s.incidents[0].description).toMatch(/Refund of \$175\.17/);
    expect(b.timeline.at(-1)).toMatchObject({ type: "incident_opened", actor: "system" });

    expect(run([issue("cancellation")], s)).toBe(s);

    s = run([resolve("INC-1", "")], s);
    expect(s.incidents[0]).toMatchObject({ status: "resolved", resolution: "Refund issued and the booking closed." });
    expect(hb102(s).refund?.amount).toBe(17517);
    expect(hb102(s).timeline.at(-1)).toMatchObject({ type: "incident_resolved" });
  });

  it("before payment: cancels with nothing to refund", () => {
    const s = run([issue("cancellation")], at("acceptance"));
    expect(hb102(s)).toMatchObject({ status: "cancelled", cancelledBy: "homeowner" });
    expect(hb102(s).refund).toBeUndefined();
    expect(openIncidents(s, "HB-102")).toHaveLength(1);
  });

  it("does nothing once the boxes are back", () => {
    const s0 = at("retrieval");
    expect(run([issue("cancellation")], s0)).toBe(s0);
  });
});

describe("simulateIssue: missing box", () => {
  it("opens one incident, marks one box missing, and blocks a duplicate", () => {
    const s0 = at("move_in");
    const s = run([issue("missing_box")], s0);
    expect(s.incidents).toEqual([
      expect.objectContaining({ id: "INC-1", type: "missing_box", status: "open", boxId: "HB-102-07", openedAt: s.now }),
    ]);
    expect(hb102(s).boxes.filter((b) => b.status === "missing").map((b) => b.id)).toEqual(["HB-102-07"]);
    expect(hb102(s).timeline.at(-1)).toMatchObject({ type: "incident_opened" });
    expect(s.notifications.slice(-2).map((n) => n.title)).toEqual(["Issue opened: HB-102", "Issue opened: HB-102"]);
    expect(run([issue("missing_box")], s)).toBe(s);
  });

  it("does nothing before the boxes are stored", () => {
    const paid = run([{ type: "pay", bookingId: "HB-102" }], at("signing"));
    expect(run([issue("missing_box")], paid)).toBe(paid);
  });

  it("holds the 60% after the dispute window and releases it on resolve", () => {
    let s = run([issue("missing_box"), advance("final_payout")], at("retrieval"));
    expect(hb102(s).status).toBe("completed");
    expect(hb102(s).payouts[1].status).toBe("held");
    expect(earnings(s).pending).toBe(hb102(s).payouts[1].amount);

    s = run([resolve("INC-1", "Found it in the car.")], s);
    const b = hb102(s);
    expect(b.boxes.find((x) => x.id === "HB-102-07")?.status).toBe("returned");
    expect(b.payouts[1]).toMatchObject({ status: "released", releasedAt: s.now });
    expect(b.timeline.slice(-2).map((e) => e.type)).toEqual(["incident_resolved", "payout_released"]);
    expect(earnings(s)).toEqual({ total: 31960 + 25972, paid: 31960 + 25972, pending: 0 });
  });

  it("resolving before the dispute window closes keeps the 60% held until it does", () => {
    let s = run([issue("missing_box"), resolve("INC-1")], at("retrieval"));
    expect(hb102(s).payouts[1].status).toBe("held");
    s = run([advance("final_payout")], s);
    expect(hb102(s).payouts[1].status).toBe("released");
  });

  it("can't be opened once the final payout is out", () => {
    const done = at("final_payout");
    expect(run([issue("missing_box")], done)).toBe(done);
  });
});

describe("simulateIssue: overdue check-in", () => {
  it("only applies once the boxes are in storage", () => {
    const signed = at("signing");
    expect(run([issue("overdue_checkin")], signed)).toBe(signed);
    const s = run([issue("overdue_checkin")], at("move_in"));
    expect(s.incidents[0]).toMatchObject({ type: "overdue_checkin", status: "open" });
    expect(s.incidents[0].description).toMatch(/was due Aug 2/);
    expect(run([issue("overdue_checkin")], s)).toBe(s);
  });

  it("resolving performs the check-in and releases the 40%", () => {
    let s = run([issue("overdue_checkin")], { ...at("move_in"), now: "2027-08-03T17:00:00.000Z" });
    expect(hb102(s).status).toBe("moved_in");
    s = run([resolve("INC-1", "Host sent the photos.")], s);
    const b = hb102(s);
    expect(b).toMatchObject({ status: "midpoint_checked", checkedInAt: s.now });
    expect(b.payouts[0]).toMatchObject({ status: "released", releasedAt: s.now, amount: 10389 });
    expect(b.timeline.slice(-3).map((e) => e.type)).toEqual(["incident_resolved", "check_in", "payout_released"]);
  });

  it("holds the 40% while open even if the check-in comes in, and releases it on resolve", () => {
    let s = run([issue("overdue_checkin"), advance("midpoint")], at("move_in"));
    expect(hb102(s).status).toBe("midpoint_checked");
    expect(hb102(s).payouts[0].status).toBe("held");
    expect(earnings(s).paid).toBe(31960);

    s = run([resolve("INC-1")], s);
    expect(hb102(s).payouts[0].status).toBe("released");
    expect(earnings(s).paid).toBe(31960 + 10389);
  });

  it("an open overdue check-in also holds the 60%", () => {
    const s = run([issue("overdue_checkin"), advance("final_payout")], at("move_in"));
    expect(hb102(s).status).toBe("completed");
    expect(hb102(s).payouts.map((p) => p.status)).toEqual(["held", "held"]);
    const resolved = run([resolve("INC-1")], s);
    expect(hb102(resolved).payouts.map((p) => p.status)).toEqual(["released", "released"]);
  });
});

describe("resolveIssue", () => {
  it("ignores unknown or already resolved incidents", () => {
    const s = run([issue("missing_box"), resolve("INC-1")], at("move_in"));
    expect(run([resolve("INC-1")], s)).toBe(s);
    expect(run([resolve("INC-9")], s)).toBe(s);
  });

  it("numbers incidents in order across types and bookings", () => {
    // HB-101 is completed by then (#25), so it can no longer take a missing-box issue
    const s = run([issue("missing_box"), issue("overdue_checkin"), issue("missing_box", "HB-101")], at("move_in"));
    expect(s.incidents.map((i) => `${i.id} ${i.bookingId} ${i.type}`)).toEqual([
      "INC-1 HB-102 missing_box",
      "INC-2 HB-102 overdue_checkin",
    ]);
    expect(openIncidents(s, "HB-102")).toHaveLength(2);
  });
});
