import { describe, expect, it } from "vitest";
import {
  addHours,
  daysBetween,
  hoursBetween,
  midpointOf,
  percentBetween,
  startOfDay,
  toISODate,
} from "./dates";

describe("dates", () => {
  it("converts between dates and moments", () => {
    expect(startOfDay("2027-06-15")).toBe("2027-06-15T00:00:00.000Z");
    expect(toISODate("2027-06-15T17:30:00.000Z")).toBe("2027-06-15");
  });

  it("counts days and hours", () => {
    expect(daysBetween("2027-06-15", "2027-09-15")).toBe(92);
    expect(daysBetween("2027-06-15", "2027-06-10")).toBe(-5);
    expect(hoursBetween("2027-06-15T00:00:00.000Z", addHours("2027-06-15T00:00:00.000Z", 18))).toBe(18);
  });

  it("finds the midpoint and percent elapsed", () => {
    const mid = midpointOf("2027-06-15", "2027-09-15");
    expect(mid).toBe("2027-07-31T00:00:00.000Z");
    expect(percentBetween(startOfDay("2027-06-15"), startOfDay("2027-09-15"), mid)).toBe(50);
    expect(percentBetween(startOfDay("2027-06-15"), startOfDay("2027-09-15"), "2027-01-01T00:00:00.000Z")).toBe(0);
    expect(percentBetween(startOfDay("2027-06-15"), startOfDay("2027-09-15"), "2028-01-01T00:00:00.000Z")).toBe(100);
  });
});
