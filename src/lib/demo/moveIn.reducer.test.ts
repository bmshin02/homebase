/** Drop-off appointment (#33): the student picks when to bring boxes on or after the start date. */
import { describe, expect, it } from "vitest";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import type { Booking, DemoState } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) => actions.reduce(demoReducer, start);
const booking = (state: DemoState, id = "HB-102"): Booking => state.bookings.find((b) => b.id === id)!;

const REQUESTED: DemoAction[] = [{ type: "requestBooking", listingId: "oakwood-garage" }];
const ACCEPTED: DemoAction[] = [...REQUESTED, { type: "acceptRequest", bookingId: "HB-102" }];

describe("scheduleMoveIn", () => {
  it("sets the drop-off time once the host has accepted, and tells the host", () => {
    const s = run(ACCEPTED);
    const at = `${booking(s).startDate}T17:00:00.000Z`;
    const next = demoReducer(s, { type: "scheduleMoveIn", bookingId: "HB-102", at });
    expect(booking(next).moveInAt).toBe(at);
    expect(next.notifications.at(-1)).toMatchObject({ role: "homeowner", href: "/homeowner/calendar" });
  });

  it("can be changed until the boxes are moved in", () => {
    let s = run(ACCEPTED);
    const start = booking(s).startDate;
    s = demoReducer(s, { type: "scheduleMoveIn", bookingId: "HB-102", at: `${start}T17:00:00.000Z` });
    s = demoReducer(s, { type: "scheduleMoveIn", bookingId: "HB-102", at: `${start}T20:00:00.000Z` });
    expect(booking(s).moveInAt).toBe(`${start}T20:00:00.000Z`);
  });

  it("is ignored before acceptance, before the start date, after the midpoint or after move-in", () => {
    const requested = run(REQUESTED);
    const start = booking(requested).startDate;
    expect(demoReducer(requested, { type: "scheduleMoveIn", bookingId: "HB-102", at: `${start}T17:00:00.000Z` })).toBe(requested);

    const accepted = run(ACCEPTED);
    const before = new Date(Date.parse(`${start}T17:00:00.000Z`) - 86_400_000).toISOString();
    expect(demoReducer(accepted, { type: "scheduleMoveIn", bookingId: "HB-102", at: before })).toBe(accepted);
    const late = new Date(Date.parse(booking(accepted).midpointAt) + 86_400_000).toISOString();
    expect(demoReducer(accepted, { type: "scheduleMoveIn", bookingId: "HB-102", at: late })).toBe(accepted);

    const moved = demoReducer(accepted, { type: "advanceTo", milestone: "move_in" });
    expect(booking(moved).status).toBe("moved_in");
    expect(demoReducer(moved, { type: "scheduleMoveIn", bookingId: "HB-102", at: `${start}T17:00:00.000Z` })).toBe(moved);
  });

  it("advancing to move-in uses the booked drop-off time", () => {
    let s = run(ACCEPTED);
    const at = `${booking(s).startDate}T13:00:00.000Z`;
    s = demoReducer(s, { type: "scheduleMoveIn", bookingId: "HB-102", at });
    s = demoReducer(s, { type: "advanceTo", milestone: "move_in" });
    expect(booking(s).movedInAt).toBe(at);
  });
});
