import { describe, expect, it } from "vitest";
import type { Listing, PriceBreakdown, SpaceEstimate, StorageNeeds } from "../types";
import { findMatches } from "./matching";

function listing(overrides: Partial<Listing> & { id: string }): Listing {
  return {
    hostId: "host-1",
    title: `Listing ${overrides.id}`,
    spaceType: "garage",
    description: "",
    photos: [],
    approxLocation: { lat: 33.65, lng: -117.84 },
    neighborhood: "Turtle Rock",
    distanceMiles: 1.5,
    pricePerMonth: 9000,
    capacityBoxes: 30,
    capacityCuFt: 120, // ratio 1.2 vs. the estimate below: an ideal fit
    features: [],
    movingMethods: ["self_dropoff"],
    availableFrom: "2027-06-01",
    availableTo: "2027-09-30",
    rating: 0,
    reviews: [],
    isActive: true,
    ...overrides,
  };
}

const estimate: SpaceEstimate = {
  itemsCuFt: 83,
  requiredCuFt: 100,
  boxEquivalents: 25,
  sizeCategory: "half_room",
  days: 90,
  months: 3,
};

const needs: StorageNeeds = {
  boxes: { small: 5, medium: 15, large: 5 },
  largeItems: {},
  startDate: "2027-06-15",
  endDate: "2027-09-01",
  movingMethod: "self_dropoff",
};

function priceFor(l: Listing): PriceBreakdown {
  const storage = l.pricePerMonth * 3;
  return { months: 3, storage, moving: 0, commission: 0, total: storage, hostPayout: storage };
}

function run(listings: Listing[], needsPatch: Partial<StorageNeeds> = {}) {
  return findMatches({ listings, needs: { ...needs, ...needsPatch }, estimate, priceFor });
}

function ids(listings: Listing[], needsPatch: Partial<StorageNeeds> = {}) {
  return run(listings, needsPatch).map((m) => m.listing.id);
}

describe("findMatches filtering", () => {
  it("keeps a listing that fits everything", () => {
    expect(ids([listing({ id: "ok" })])).toEqual(["ok"]);
  });

  it("excludes listings too small by cubic feet or by boxes", () => {
    const listings = [
      listing({ id: "ok" }),
      listing({ id: "small-cuft", capacityCuFt: 99 }),
      listing({ id: "small-boxes", capacityBoxes: 24 }),
      listing({ id: "exact", capacityCuFt: 100, capacityBoxes: 25 }),
    ];
    expect(ids(listings).sort()).toEqual(["exact", "ok"]);
  });

  it("excludes listings whose availability doesn't cover the dates", () => {
    const listings = [
      listing({ id: "ok" }),
      listing({ id: "starts-late", availableFrom: "2027-06-16" }),
      listing({ id: "ends-early", availableTo: "2027-08-31" }),
      listing({ id: "exact", availableFrom: "2027-06-15", availableTo: "2027-09-01" }),
    ];
    expect(ids(listings).sort()).toEqual(["exact", "ok"]);
  });

  it("excludes listings that don't support the chosen moving method", () => {
    const listings = [
      listing({ id: "self-only" }),
      listing({ id: "pickup", movingMethods: ["self_dropoff", "host_pickup"] }),
    ];
    expect(ids(listings, { movingMethod: "host_pickup" })).toEqual(["pickup"]);
  });

  it("excludes inactive listings", () => {
    expect(ids([listing({ id: "paused", isActive: false }), listing({ id: "ok" })])).toEqual(["ok"]);
  });

  it("excludes listings over the max price or max distance", () => {
    const listings = [
      listing({ id: "ok", pricePerMonth: 9000, distanceMiles: 2 }),
      listing({ id: "pricey", pricePerMonth: 9001 }),
      listing({ id: "far", distanceMiles: 2.1 }),
    ];
    expect(ids(listings, { maxPricePerMonth: 9000, maxDistanceMiles: 2 })).toEqual(["ok"]);
  });

  it("excludes listings missing a required feature", () => {
    const listings = [
      listing({ id: "both", features: ["indoor", "climate_controlled"] }),
      listing({ id: "indoor-only", features: ["indoor"] }),
    ];
    expect(ids(listings, { requiredFeatures: ["indoor", "climate_controlled"] })).toEqual(["both"]);
  });

  it("returns an empty list when nothing fits", () => {
    expect(run([listing({ id: "tiny", capacityCuFt: 10 })])).toEqual([]);
  });
});

describe("findMatches ranking", () => {
  it("ranks a cheaper listing higher when fit and distance are equal", () => {
    const listings = [
      listing({ id: "pricey", pricePerMonth: 12000 }),
      listing({ id: "cheap", pricePerMonth: 8000 }),
    ];
    const matches = run(listings);
    expect(matches.map((m) => m.listing.id)).toEqual(["cheap", "pricey"]);
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
  });

  it("ranks a closer listing higher when price and fit are equal", () => {
    const listings = [
      listing({ id: "far", distanceMiles: 3.4 }),
      listing({ id: "near", distanceMiles: 0.8 }),
    ];
    const matches = run(listings);
    expect(matches.map((m) => m.listing.id)).toEqual(["near", "far"]);
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
  });

  it("prefers modest spare capacity over a far bigger space", () => {
    const listings = [
      listing({ id: "huge", capacityCuFt: 450, capacityBoxes: 120 }),
      listing({ id: "snug", capacityCuFt: 130 }),
    ];
    const matches = run(listings);
    expect(matches.map((m) => m.listing.id)).toEqual(["snug", "huge"]);
    expect(matches[0].score).toBeGreaterThan(matches[1].score);
  });

  it("scores are integers from 0 to 100, with a perfect lone match at 100", () => {
    expect(run([listing({ id: "solo" })])[0].score).toBe(100);
    const matches = run([
      listing({ id: "a", pricePerMonth: 30000, distanceMiles: 9.9, capacityCuFt: 900 }),
      listing({ id: "b", pricePerMonth: 5000, distanceMiles: 0 }),
      listing({ id: "c", capacityCuFt: 101 }),
    ]);
    for (const m of matches) {
      expect(Number.isInteger(m.score)).toBe(true);
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.score).toBeLessThanOrEqual(100);
    }
  });

  it("breaks score ties by id", () => {
    expect(ids([listing({ id: "b" }), listing({ id: "a" })])).toEqual(["a", "b"]);
  });

  it("uses priceFor for each match's price", () => {
    const [match] = run([listing({ id: "ok", pricePerMonth: 7500 })]);
    expect(match.price.total).toBe(22500);
  });
});

describe("findMatches recommendations", () => {
  it("marks the top 2 as recommended", () => {
    const matches = run([
      listing({ id: "a", pricePerMonth: 8000 }),
      listing({ id: "b", pricePerMonth: 9000 }),
      listing({ id: "c", pricePerMonth: 10000 }),
    ]);
    expect(matches.map((m) => [m.listing.id, m.recommended])).toEqual([
      ["a", true],
      ["b", true],
      ["c", false],
    ]);
  });

  it("recommends the only match when there is one", () => {
    const matches = run([listing({ id: "solo" })]);
    expect(matches).toHaveLength(1);
    expect(matches[0].recommended).toBe(true);
  });
});

describe("findMatches reasons", () => {
  it("explains an Oakwood-Garage-like listing", () => {
    const [match] = run([
      listing({ id: "oakwood", distanceMiles: 1.2, features: ["ground_floor", "enclosed"] }),
    ]);
    expect(match.reasons).toEqual([
      "1.2 miles from campus",
      "Ground floor, enclosed storage",
      "Matches capacity requirements",
    ]);
    expect(match.reasonText).toBe(
      "1.2 miles from campus. Ground floor, enclosed storage. Matches capacity requirements.",
    );
  });

  it("mentions indoor climate control and moving when offered", () => {
    const [match] = run(
      [
        listing({
          id: "room",
          distanceMiles: 2.1,
          features: ["climate_controlled", "indoor", "flexible_access"],
          movingMethods: ["self_dropoff", "host_pickup"],
        }),
      ],
      { movingMethod: "host_pickup" },
    );
    expect(match.reasonText).toBe(
      "2.1 miles from campus. Indoor, climate-controlled storage. Flexible access. Moving available. Matches capacity requirements.",
    );
  });

  it("formats distance with one decimal and a singular mile at exactly 1", () => {
    const text = (distanceMiles: number) =>
      run([listing({ id: "x", distanceMiles })])[0].reasons[0];
    expect(text(0.8)).toBe("0.8 miles from campus");
    expect(text(1)).toBe("1 mile from campus");
    expect(text(1.04)).toBe("1 mile from campus");
    expect(text(2)).toBe("2.0 miles from campus");
  });
});

describe("findMatches purity", () => {
  it("is deterministic and doesn't mutate its input", () => {
    const listings = [
      listing({ id: "c", pricePerMonth: 10000, distanceMiles: 0.5 }),
      listing({ id: "a", pricePerMonth: 8000, distanceMiles: 3 }),
      listing({ id: "b", pricePerMonth: 9000, distanceMiles: 1.2, features: ["indoor"] }),
    ];
    const snapshot = structuredClone(listings);
    const needsCopy = structuredClone(needs);
    const first = run(listings);
    const second = run(listings);
    expect(second).toEqual(first);
    expect(listings).toEqual(snapshot);
    expect(listings.map((l) => l.id)).toEqual(["c", "a", "b"]);
    expect(needs).toEqual(needsCopy);
  });
});
