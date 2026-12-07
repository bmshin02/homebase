import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CHECK_IN_WINDOW_HOURS, STUDENT_FEE_RATE, HOST_RESPONSE_HOURS } from "./config";
import { addHours, midpointOf } from "./engine/dates";
import { createSeedState, DEMO_STATE_VERSION } from "./seed";

const STREET_ADDRESS = /\d+\s+\w+\s+(St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Ct|Way)\b/i;

function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.sqrt(h));
}

describe("createSeedState", () => {
  it("returns a fresh deep copy each call", () => {
    const a = createSeedState();
    a.listings[0].title = "Changed";
    a.listings[0].features.push("flexible_access");
    a.bookings[0].payouts[1].status = "released";
    a.movingOptions[0].priceOneWay = 999;
    a.needs.boxes.medium = 99;

    const b = createSeedState();
    expect(b.listings[0].title).toBe("Oakwood Garage");
    expect(b.listings[0].features).toEqual(["ground_floor", "enclosed", "locked"]);
    expect(b.bookings[0].payouts[1].status).toBe("held");
    expect(b.movingOptions[0].priceOneWay).toBe(0);
    expect(b.needs.boxes.medium).toBe(6);
  });

  it("has the expected top-level values", () => {
    const s = createSeedState();
    expect(s.version).toBe(DEMO_STATE_VERSION);
    expect(s.role).toBe("student");
    expect(s.now).toBe("2027-05-20T17:00:00.000Z");
    expect(s.campus.name).toBe("UC Irvine");
    expect(s.student.id).toBe("student-demo");
    expect(s.homeowner.id).toBe("host-demo");
    expect(s.activeBookingId).toBeNull();
    expect(s.incidents).toEqual([]);
    expect(s.needs).toMatchObject({
      boxes: { small: 0, medium: 6, large: 0 },
      largeItems: { suitcase: 1 },
      startDate: "2027-06-15",
      endDate: "2027-09-15",
      movingMethod: "self_dropoff",
    });
  });

  it("never exposes a street address on a listing", () => {
    for (const l of createSeedState().listings) {
      for (const text of [l.title, l.description, l.neighborhood]) {
        expect(text, l.id).not.toMatch(STREET_ADDRESS);
      }
    }
  });

  it("uses unique ids and only references people that exist", () => {
    const s = createSeedState();
    const people = [s.student, s.homeowner, ...s.people];
    const personIds = new Set(people.map((p) => p.id));
    const ids = [
      ...people.map((p) => p.id),
      ...s.listings.map((l) => l.id),
      ...s.listings.flatMap((l) => l.reviews.map((r) => r.id)),
      ...s.bookings.map((b) => b.id),
      ...s.bookings.flatMap((b) => b.boxes.map((x) => x.id)),
      ...s.bookings.flatMap((b) => b.timeline.map((t) => t.id)),
      ...s.messages.map((m) => m.id),
      ...s.notifications.map((n) => n.id),
      ...s.offers.map((o) => o.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);

    for (const l of s.listings) expect(personIds.has(l.hostId), l.id).toBe(true);
    for (const b of s.bookings) {
      expect(personIds.has(b.studentId), b.id).toBe(true);
      expect(personIds.has(b.hostId), b.id).toBe(true);
      expect(s.listings.find((l) => l.id === b.listingId)?.hostId).toBe(b.hostId);
    }
  });

  it("includes the blueprint listings", () => {
    const byId = new Map(createSeedState().listings.map((l) => [l.id, l]));
    expect(byId.get("oakwood-garage")).toMatchObject({
      title: "Oakwood Garage",
      hostId: "host-demo",
      spaceType: "garage",
      pricePerMonth: 9000,
      distanceMiles: 1.2,
      capacityBoxes: 20,
    });
    expect(byId.get("maple-indoor")).toMatchObject({
      title: "Maple Indoor Storage",
      spaceType: "room",
      pricePerMonth: 12000,
      distanceMiles: 2.1,
    });
    expect(byId.get("maple-indoor")?.movingMethods).toContain("partner_movers");
    const prices = [...byId.values()].map((l) => l.pricePerMonth);
    expect(prices).toContain(10500);
    expect(prices).toContain(15000);
  });

  it("keeps every listing plausible", () => {
    const s = createSeedState();
    expect(s.listings.length).toBeGreaterThanOrEqual(10);
    for (const l of s.listings) {
      expect(l.pricePerMonth, l.id).toBeGreaterThanOrEqual(7500);
      expect(l.pricePerMonth, l.id).toBeLessThanOrEqual(16000);
      expect(l.distanceMiles, l.id).toBeLessThanOrEqual(3);
      expect(Math.abs(milesBetween(s.campus.location, l.approxLocation) - l.distanceMiles), l.id).toBeLessThan(0.3);
      expect(l.capacityCuFt, l.id).toBeGreaterThanOrEqual(l.capacityBoxes * 3);
      expect(l.capacityCuFt, l.id).toBeLessThanOrEqual(l.capacityBoxes * 5);
      expect(l.movingMethods, l.id).toContain("self_dropoff");
      expect(l.reviews.length, l.id).toBeGreaterThanOrEqual(2);
      expect(l.reviews.length, l.id).toBeLessThanOrEqual(4);
      expect(l.photos.length, l.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("references image files that exist in public/", () => {
    const s = createSeedState();
    const paths = [
      ...[s.student, s.homeowner, ...s.people].map((p) => p.avatar),
      ...s.listings.flatMap((l) => l.photos),
    ];
    for (const p of paths) expect(existsSync(join(process.cwd(), "public", p)), p).toBe(true);
  });

  it("gives the demo host two listings", () => {
    const s = createSeedState();
    expect(s.listings.filter((l) => l.hostId === "host-demo").map((l) => l.id)).toHaveLength(2);
  });

  it("has exactly one paused listing and an active one that misses the summer dates", () => {
    const s = createSeedState();
    expect(s.listings.filter((l) => !l.isActive)).toHaveLength(1);
    const missesSummer = s.listings.filter(
      (l) => l.isActive && (l.availableFrom > "2027-06-15" || l.availableTo < "2027-09-15"),
    );
    expect(missesSummer.length).toBeGreaterThanOrEqual(1);
  });
});

describe("HB-101 background booking", () => {
  const booking = () => createSeedState().bookings.find((b) => b.id === "HB-101")!;

  it("has a consistent price and 40/60 payouts", () => {
    const b = booking();
    const { price } = b;
    expect(price.hostPayout).toBe(31960);
    expect(price.commission).toBe(Math.round(price.storage * STUDENT_FEE_RATE));
    expect(price.total).toBe(price.storage + price.moving + price.commission);
    expect(b.payouts.reduce((sum, p) => sum + p.amount, 0)).toBe(price.hostPayout);
    expect(b.payouts.find((p) => p.milestone === "midpoint")).toMatchObject({
      amount: 12784,
      pct: 40,
      status: "released",
    });
    expect(b.payouts.find((p) => p.milestone === "final")).toMatchObject({ amount: 19176, pct: 60, status: "held" });
  });

  it("follows the booking spec for deadlines, timestamps and boxes", () => {
    const b = booking();
    expect(b.status).toBe("midpoint_checked");
    expect(b.respondBy).toBe(addHours(b.requestedAt, HOST_RESPONSE_HOURS));
    expect(b.midpointAt).toBe(midpointOf(b.startDate, b.endDate));
    expect(b.checkInDueAt).toBe(addHours(b.midpointAt, CHECK_IN_WINDOW_HOURS));

    const ordered = [b.requestedAt, b.acceptedAt, b.signedAt, b.paidAt, b.movedInAt, b.checkedInAt];
    expect([...ordered].sort()).toEqual(ordered);
    expect(b.checkedInAt! <= b.checkInDueAt).toBe(true);

    expect(b.boxes).toHaveLength(13);
    expect(b.boxes[0].id).toBe("HB-101-01");
    expect(b.boxes[12].id).toBe("HB-101-13");
    expect(b.boxes.every((x) => x.status === "stored" && x.history.length > 0)).toBe(true);

    const times = b.timeline.map((t) => t.at);
    expect([...times].sort()).toEqual(times);
  });
});
