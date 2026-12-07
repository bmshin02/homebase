import { describe, expect, it } from "vitest";
import { STUDENT_FEE_RATE, MOVING_OPTIONS } from "../config";
import type { Listing, MovingMethod, StorageNeeds } from "../types";
import { estimateHostEarnings, priceBooking } from "./pricing";

const listing: Listing = {
  id: "l-test",
  hostId: "h-test",
  title: "Test Garage",
  spaceType: "garage",
  description: "A test listing.",
  photos: [],
  approxLocation: { lat: 33.65, lng: -117.84 },
  neighborhood: "Turtle Rock",
  distanceMiles: 1.2,
  pricePerMonth: 9000,
  capacityBoxes: 20,
  capacityCuFt: 60,
  features: ["indoor", "enclosed"],
  movingMethods: ["self_dropoff", "host_pickup", "partner_movers"],
  availableFrom: "2027-05-01",
  availableTo: "2027-10-01",
  rating: 0,
  reviews: [],
  isActive: true,
};

function needsFor(
  startDate: string,
  endDate: string,
  movingMethod: MovingMethod = "self_dropoff",
): StorageNeeds {
  return {
    boxes: { small: 0, medium: 5, large: 0 },
    largeItems: {},
    startDate,
    endDate,
    movingMethod,
  };
}

describe("priceBooking", () => {
  it("charges $108 and pays the homeowner $94 on $100 of storage", () => {
    const price = priceBooking({ ...listing, pricePerMonth: 10000 }, needsFor("2027-06-01", "2027-07-01"), MOVING_OPTIONS);
    expect(price).toMatchObject({ commission: 800, homeownerFee: 600, total: 10800, hostPayout: 9400 });
  });

  it("prices a 3-month booking (90 days)", () => {
    const price = priceBooking(listing, needsFor("2027-06-15", "2027-09-13"), MOVING_OPTIONS);
    expect(price).toEqual({
      months: 3,
      storage: 27000,
      moving: 0,
      commission: 2160,
      total: 29160,
      homeownerFee: 1620,
      hostPayout: 25380,
    });
  });

  it("prorates June 15 to Sept 15 (92 days) as 3.07 months", () => {
    const price = priceBooking(listing, needsFor("2027-06-15", "2027-09-15"), MOVING_OPTIONS);
    expect(price.months).toBe(3.07);
    expect(price.storage).toBe(Math.round(9000 * 3.07));
    expect(price.storage).toBe(27630);
    expect(price.commission).toBe(Math.round(STUDENT_FEE_RATE * 27630));
  });

  it("prorates a partial month by day", () => {
    const price = priceBooking(listing, needsFor("2027-06-01", "2027-06-11"), MOVING_OPTIONS);
    expect(price.months).toBe(0.33);
    expect(price.storage).toBe(2970);
    expect(price.commission).toBe(238);
    expect(price.total).toBe(3208);
  });

  it("charges the commission on storage only, not moving", () => {
    const price = priceBooking(
      listing,
      needsFor("2027-06-15", "2027-09-13", "partner_movers"),
      MOVING_OPTIONS,
    );
    expect(price.commission).toBe(Math.round(STUDENT_FEE_RATE * price.storage));
    expect(price.commission).toBe(2160);
  });

  describe("moving methods", () => {
    const start = "2027-06-15";
    const end = "2027-09-13";

    it("self_dropoff is free", () => {
      const price = priceBooking(listing, needsFor(start, end, "self_dropoff"), MOVING_OPTIONS);
      expect(price.moving).toBe(0);
      expect(price.hostPayout).toBe(25380);
    });

    it("host_pickup is a 7000 round trip paid to the host", () => {
      const price = priceBooking(listing, needsFor(start, end, "host_pickup"), MOVING_OPTIONS);
      expect(price.moving).toBe(7000);
      expect(price.total).toBe(27000 + 7000 + 2160);
      expect(price.hostPayout).toBe(25380 + 7000);
    });

    it("partner_movers is a 12000 round trip not paid to the host", () => {
      const price = priceBooking(listing, needsFor(start, end, "partner_movers"), MOVING_OPTIONS);
      expect(price.moving).toBe(12000);
      expect(price.total).toBe(27000 + 12000 + 2160);
      expect(price.hostPayout).toBe(25380);
    });

    it("throws when the method has no moving option", () => {
      const onlySelf = MOVING_OPTIONS.filter((o) => o.method === "self_dropoff");
      expect(() => priceBooking(listing, needsFor(start, end, "host_pickup"), onlySelf)).toThrow(
        /host_pickup/,
      );
    });
  });

  it("total always equals storage + moving + commission, all integers", () => {
    const cases: Array<[number, string, string, MovingMethod]> = [
      [9000, "2027-06-15", "2027-09-15", "self_dropoff"],
      [4999, "2027-05-03", "2027-08-29", "host_pickup"],
      [12345, "2027-06-01", "2027-06-02", "partner_movers"],
      [7777, "2027-01-31", "2027-03-01", "host_pickup"],
      [15050, "2027-06-10", "2027-10-07", "partner_movers"],
      [3333, "2027-02-28", "2028-02-29", "self_dropoff"],
    ];
    for (const [pricePerMonth, start, end, method] of cases) {
      const price = priceBooking(
        { ...listing, pricePerMonth },
        needsFor(start, end, method),
        MOVING_OPTIONS,
      );
      expect(price.total).toBe(price.storage + price.moving + price.commission);
      const amounts = [price.storage, price.moving, price.commission, price.total, price.hostPayout];
      for (const amount of amounts) {
        expect(Number.isInteger(amount)).toBe(true);
      }
    }
  });

  it("returns zero months and storage when the end is before the start", () => {
    const price = priceBooking(listing, needsFor("2027-09-13", "2027-06-15"), MOVING_OPTIONS);
    expect(price.months).toBe(0);
    expect(price.storage).toBe(0);
    expect(price.commission).toBe(0);
    expect(price.total).toBe(0);
  });

  it("returns zero months when start and end are the same day", () => {
    const price = priceBooking(listing, needsFor("2027-06-15", "2027-06-15"), MOVING_OPTIONS);
    expect(price.months).toBe(0);
    expect(price.storage).toBe(0);
  });
});

describe("estimateHostEarnings", () => {
  it("multiplies capacity, rate and months at full occupancy by default", () => {
    expect(estimateHostEarnings({ capacityBoxes: 20, ratePerBoxPerMonth: 450, months: 3 })).toBe(
      25380,
    );
  });

  it("scales by occupancy", () => {
    expect(
      estimateHostEarnings({
        capacityBoxes: 20,
        ratePerBoxPerMonth: 450,
        months: 3,
        occupancyPct: 65,
      }),
    ).toBe(16497);
  });

  it("rounds to whole cents", () => {
    const amount = estimateHostEarnings({
      capacityBoxes: 7,
      ratePerBoxPerMonth: 333,
      months: 3.07,
      occupancyPct: 65,
    });
    expect(Number.isInteger(amount)).toBe(true);
    const gross = Math.round((7 * 333 * 3.07 * 65) / 100);
    expect(amount).toBe(gross - Math.round(gross * 0.06));
  });

  it("never returns a negative amount", () => {
    expect(estimateHostEarnings({ capacityBoxes: 20, ratePerBoxPerMonth: 450, months: -2 })).toBe(
      0,
    );
    expect(estimateHostEarnings({ capacityBoxes: 0, ratePerBoxPerMonth: 450, months: 3 })).toBe(0);
  });
});
