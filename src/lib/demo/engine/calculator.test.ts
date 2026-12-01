import { describe, expect, it } from "vitest";
import type { BoxSize, LargeItemKind, StorageNeeds } from "../types";
import { estimateSpace, sizeCategoryLabel } from "./calculator";

function needs(
  boxes: Partial<Record<BoxSize, number>> = {},
  largeItems: Partial<Record<LargeItemKind, number>> = {},
  startDate = "2027-06-15",
  endDate = "2027-09-15",
): StorageNeeds {
  return {
    boxes: { small: 0, medium: 0, large: 0, ...boxes },
    largeItems,
    startDate,
    endDate,
    movingMethod: "self_dropoff",
  };
}

describe("estimateSpace", () => {
  it("estimates a typical dorm move-out", () => {
    // 6 medium (3.0 cu ft each) + suitcase (4) + mini fridge (6) = 28 cu ft; +20% buffer = 33.6.
    expect(estimateSpace(needs({ medium: 6 }, { suitcase: 1, mini_fridge: 1 }))).toEqual({
      itemsCuFt: 28,
      requiredCuFt: 33.6,
      boxEquivalents: 10,
      sizeCategory: "small_closet",
      days: 92,
      months: 3.07,
    });
  });

  it("returns zero for an empty load", () => {
    const estimate = estimateSpace(needs({}, {}, "2027-06-15", "2027-06-15"));
    expect(estimate).toEqual({
      itemsCuFt: 0,
      requiredCuFt: 0,
      boxEquivalents: 0,
      sizeCategory: "small_closet",
      days: 0,
      months: 0,
    });
  });

  it("clamps the duration to 0 when end is before start", () => {
    const estimate = estimateSpace(needs({ medium: 1 }, {}, "2027-09-15", "2027-06-15"));
    expect(estimate.days).toBe(0);
    expect(estimate.months).toBe(0);
  });

  it("prorates months over 30-day months", () => {
    expect(estimateSpace(needs({}, {}, "2027-06-15", "2027-07-15")).months).toBe(1);
    expect(estimateSpace(needs({}, {}, "2027-06-15", "2027-07-30")).months).toBe(1.5);
  });

  it("rounds box volumes and buffer to 1 decimal", () => {
    // Small box: 16×12×12 / 1728 = 1.333… → 1.3; ×1.2 = 1.56 → 1.6.
    expect(estimateSpace(needs({ small: 1 }))).toMatchObject({
      itemsCuFt: 1.3,
      requiredCuFt: 1.6,
      boxEquivalents: 1,
    });
    // Large box: 24×18×18 / 1728 = 4.5; ×1.2 = 5.4; 1.5 medium boxes → 2.
    expect(estimateSpace(needs({ large: 1 }))).toMatchObject({
      itemsCuFt: 4.5,
      requiredCuFt: 5.4,
      boxEquivalents: 2,
    });
  });

  it("treats negative counts as 0", () => {
    const withNegatives = estimateSpace(
      needs({ small: -3, medium: 6, large: -1 }, { suitcase: 1, mini_fridge: 1, bike: -2 }),
    );
    expect(withNegatives).toEqual(estimateSpace(needs({ medium: 6 }, { suitcase: 1, mini_fridge: 1 })));
  });

  describe("size categories", () => {
    const cases: [string, StorageNeeds, number, string][] = [
      ["40 cu ft", needs({}, { suitcase: 10 }), 48, "small_closet"],
      // 11 small (14.67) + bike + desk chair + lamp (27) = 41.7 → ×1.2 = 50.04 → 50.0, the max.
      ["at the small-closet max", needs({ small: 11 }, { bike: 1, desk_chair: 1, lamp: 1 }), 50, "small_closet"],
      ["3 bikes", needs({}, { bike: 3 }), 54, "half_room"],
      ["at the half-room max", needs({}, { bike: 8, tv: 1 }), 150, "half_room"],
      ["just over half room", needs({}, { bike: 8, mini_fridge: 1 }), 151.2, "full_room"],
      ["22 bikes", needs({}, { bike: 22 }), 396, "full_room"],
      // 250 small = 333.3 → ×1.2 = 399.96 → 400.0, the max.
      ["at the full-room max", needs({ small: 250 }), 400, "full_room"],
      ["23 bikes", needs({}, { bike: 23 }), 414, "garage_bay"],
    ];

    it.each(cases)("%s", (_name, input, requiredCuFt, sizeCategory) => {
      const estimate = estimateSpace(input);
      expect(estimate.requiredCuFt).toBe(requiredCuFt);
      expect(estimate.sizeCategory).toBe(sizeCategory);
    });
  });
});

describe("sizeCategoryLabel", () => {
  it("labels every category", () => {
    expect(sizeCategoryLabel("small_closet")).toBe("Small closet");
    expect(sizeCategoryLabel("half_room")).toBe("Half room");
    expect(sizeCategoryLabel("full_room")).toBe("Full room");
    expect(sizeCategoryLabel("garage_bay")).toBe("Garage bay");
  });
});
