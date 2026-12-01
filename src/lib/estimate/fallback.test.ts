import { describe, expect, it } from "vitest";
import { estimateSpace } from "@/lib/demo/engine/calculator";
import { fallbackEstimate, parseFallback } from "./fallback";

describe("fallback estimator", () => {
  it("parses the plan's example list", () => {
    const res = fallbackEstimate("2 suitcases, mini fridge, 6 boxes, bike, desk chair");
    expect(res.source).toBe("fallback");
    expect(res.needs.boxes).toEqual({ small: 0, medium: 6, large: 0 });
    expect(res.needs.largeItems).toEqual({ suitcase: 2, mini_fridge: 1, bike: 1, desk_chair: 1 });
    expect(res.needs.customBoxes).toBeUndefined();
    expect(res.items).toEqual([
      { name: "Medium box", quantity: 6, cuFt: 18 },
      { name: "Suitcase", quantity: 2, cuFt: 8 },
      { name: "Mini fridge", quantity: 1, cuFt: 6 },
      { name: "Bike", quantity: 1, cuFt: 15 },
      { name: "Desk chair", quantity: 1, cuFt: 10 },
    ]);
  });

  it("feeds the calculator directly", () => {
    const res = fallbackEstimate("2 suitcases, mini fridge, 6 boxes, bike, desk chair");
    const estimate = estimateSpace({
      ...res.needs,
      startDate: "2027-06-01",
      endDate: "2027-08-30",
      movingMethod: "self_dropoff",
    });
    expect(estimate.itemsCuFt).toBe(57); // 18 + 8 + 6 + 15 + 10
  });

  it("reads number words, articles and 'and' separators", () => {
    const res = fallbackEstimate("two suitcases and a mini fridge & twelve boxes plus a lamp");
    expect(res.needs.boxes.medium).toBe(12);
    expect(res.needs.largeItems).toEqual({ suitcase: 2, mini_fridge: 1, lamp: 1 });
  });

  it("reads every number word from one to twenty", () => {
    const words = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
    words.forEach((word, i) => {
      expect(parseFallback(`${word} boxes`).boxes.medium).toBe(i + 1);
    });
  });

  it("maps box sizes, with plain boxes as medium", () => {
    const res = fallbackEstimate("3 small boxes, large boxes, 2 big boxes, 4 boxes, small box");
    expect(res.needs.boxes).toEqual({ small: 4, medium: 4, large: 3 });
  });

  it("handles 'x2' suffixes, pairs and new lines", () => {
    const res = fallbackEstimate("suitcase x2\na pair of lamps\nTV");
    expect(res.needs.largeItems).toEqual({ suitcase: 2, lamp: 2, tv: 1 });
  });

  it("finds several items in one phrase and sums repeats", () => {
    const res = fallbackEstimate("2 suitcases 6 boxes; 1 suitcase");
    expect(res.needs.largeItems.suitcase).toBe(3);
    expect(res.needs.boxes.medium).toBe(6);
  });

  it("recognizes synonyms", () => {
    const res = fallbackEstimate("bicycle, office chair, refrigerator, carpet, mattress topper, television");
    expect(res.needs.largeItems).toEqual({
      bike: 1,
      desk_chair: 1,
      mini_fridge: 1,
      rug: 1,
      mattress_topper: 1,
      tv: 1,
    });
  });

  it("notes unknown items and ignores them in the counts", () => {
    const res = fallbackEstimate("guitar, 2 boxes, standing mirror");
    expect(res.needs.boxes.medium).toBe(2);
    expect(res.needs.largeItems).toEqual({});
    expect(res.notes).toContain("Not recognized: guitar, standing mirror");
  });

  it("clamps huge quantities to 200", () => {
    expect(fallbackEstimate("999 boxes").needs.boxes.medium).toBe(200);
  });

  it("returns empty needs for text with no known items", () => {
    const res = fallbackEstimate("just some stuff");
    expect(res.items).toEqual([]);
    expect(res.needs.boxes).toEqual({ small: 0, medium: 0, large: 0 });
    expect(res.notes).toContain("Not recognized: just some stuff");
  });
});
