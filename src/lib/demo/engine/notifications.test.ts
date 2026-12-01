import { describe, expect, it } from "vitest";
import { createSeedState } from "../seed";
import type { Booking, BookingEvent, Payout } from "../types";
import {
  eventNotifications,
  NOTIFICATION_HREFS,
  payoutNotifications,
  requestNotifications,
  type NotificationNames,
} from "./notifications";

const NAMES: NotificationNames = { student: "Alex", host: "Maria", place: "Oakwood Garage" };

/** HB-101 from the seed, renamed HB-102, as a realistic booking to word notifications for. */
function sampleBooking(): Booking {
  const hb101 = createSeedState().bookings[0];
  return { ...hb101, id: "HB-102" };
}

const PORTAL_HREFS = new Set<string>(Object.values(NOTIFICATION_HREFS));

const EVENTS: [BookingEvent, { role: string; title: string; href: string }[]][] = [
  [{ type: "accept" }, [{ role: "student", title: "Maria accepted your request", href: "/student/bookings" }]],
  [{ type: "decline" }, [{ role: "student", title: "Request declined", href: "/student/bookings" }]],
  [
    { type: "sign", signerName: "Alex" },
    [{ role: "homeowner", title: "Contract signed: HB-102", href: "/homeowner/bookings" }],
  ],
  [{ type: "pay" }, [{ role: "homeowner", title: "Booking confirmed: HB-102", href: "/homeowner/inventory" }]],
  [
    { type: "move_in" },
    [
      { role: "student", title: "Your boxes are stored", href: "/student/boxes" },
      { role: "homeowner", title: "Move-in complete: HB-102", href: "/homeowner/inventory" },
    ],
  ],
  [{ type: "check_in" }, [{ role: "student", title: "Midpoint report ready", href: "/student/boxes" }]],
  [
    { type: "schedule_retrieval", at: "2027-06-10T17:00:00.000Z" },
    [{ role: "homeowner", title: "Retrieval scheduled: HB-102", href: "/homeowner/inventory" }],
  ],
  [{ type: "retrieve" }, [{ role: "student", title: "Your boxes are back", href: "/student/boxes" }]],
  [
    { type: "close_dispute_window" },
    [{ role: "student", title: "Booking complete: HB-102", href: "/student/bookings" }],
  ],
  [
    { type: "cancel", reason: "Plans changed", by: "student" },
    [{ role: "homeowner", title: "Booking cancelled: HB-102", href: "/homeowner/bookings" }],
  ],
  [
    { type: "cancel", reason: "Roof leak", by: "homeowner" },
    [{ role: "student", title: "Booking cancelled: HB-102", href: "/student/bookings" }],
  ],
  [
    { type: "cancel", reason: "Expired" },
    [
      { role: "student", title: "Booking cancelled: HB-102", href: "/student/bookings" },
      { role: "homeowner", title: "Booking cancelled: HB-102", href: "/homeowner/bookings" },
    ],
  ],
];

describe("eventNotifications", () => {
  it.each(EVENTS)("$type notifies the right people", (event, expected) => {
    const out = eventNotifications(sampleBooking(), event, NAMES);
    expect(out.map(({ role, title, href }) => ({ role, title, href }))).toEqual(expected);
    for (const n of out) {
      expect(n.body.length).toBeGreaterThan(10);
      expect(PORTAL_HREFS.has(n.href!)).toBe(true);
    }
  });

  it("words bodies with names, dates and money", () => {
    const b = sampleBooking();
    const body = (event: BookingEvent) => eventNotifications(b, event, NAMES)[0].body;
    expect(body({ type: "accept" })).toBe("Oakwood Garage is yours for HB-102. Sign your storage contract to continue.");
    expect(body({ type: "sign", signerName: "Alex" })).toBe("Alex signed the storage contract. Payment is next.");
    expect(body({ type: "pay" })).toMatch(/^Alex paid \$[\d,.]+\. HomeBase holds your \$[\d,.]+ payout/);
    expect(body({ type: "schedule_retrieval", at: "2027-06-10T17:00:00.000Z" })).toBe("Alex will pick up on Jun 10.");
    expect(body({ type: "retrieve" })).toMatch(/within 48 hours/);
    expect(body({ type: "cancel", reason: "Plans changed", by: "student" })).toBe(
      "Alex cancelled the booking at Oakwood Garage. Reason: Plans changed",
    );
  });

  it("mentions a refund to the student when the booking has one", () => {
    const b: Booking = { ...sampleBooking(), refund: { amount: 12345, at: "2027-06-01T00:00:00.000Z", reason: "x" } };
    const [n] = eventNotifications(b, { type: "cancel", reason: "Roof leak", by: "homeowner" }, NAMES);
    expect(n.body).toBe("Maria cancelled your booking at Oakwood Garage. Reason: Roof leak $123.45 is on its way back to you.");
  });

  it("is deterministic", () => {
    const b = sampleBooking();
    expect(eventNotifications(b, { type: "pay" }, NAMES)).toEqual(eventNotifications(b, { type: "pay" }, NAMES));
  });
});

describe("requestNotifications", () => {
  it("tells the host about a new request with item count, days and response window", () => {
    const [n] = requestNotifications(sampleBooking(), NAMES);
    expect(n).toMatchObject({ role: "homeowner", href: "/homeowner/bookings" });
    expect(n.title).toMatch(/^New request: \d+ box(es)?, \d+ days?$/);
    expect(n.body).toBe("Alex wants to store at Oakwood Garage (HB-102). Respond within 18 hours.");
  });
});

describe("payoutNotifications", () => {
  const midpoint: Payout = { milestone: "midpoint", pct: 40, amount: 11052, status: "released" };
  const final: Payout = { milestone: "final", pct: 60, amount: 16578, status: "released" };

  it("tells the host the amount and the student their host was paid", () => {
    const out = payoutNotifications(sampleBooking(), midpoint, NAMES);
    expect(out.map((n) => [n.role, n.title, n.href])).toEqual([
      ["student", "Your host was paid 40% after the midpoint check-in", "/student/payments"],
      ["homeowner", "40% payout released: $110.52 for HB-102", "/homeowner/earnings"],
    ]);
  });

  it("words the final payout", () => {
    const out = payoutNotifications(sampleBooking(), final, NAMES);
    expect(out.map((n) => n.title)).toEqual([
      "Your host was paid 60% after the dispute window closed",
      "60% payout released: $165.78 for HB-102",
    ]);
    expect(out[0].body).toBe("HomeBase released $165.78 of your HB-102 payment to Maria.");
  });
});
