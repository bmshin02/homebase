import { describe, expect, it } from "vitest";
import { formatDuration } from "./countdown";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatDuration", () => {
  it("shows days and hours", () => {
    expect(formatDuration(2 * DAY + 4 * HOUR + 30 * MIN)).toBe("2 days 4 hours");
    expect(formatDuration(1 * DAY + 1 * HOUR)).toBe("1 day 1 hour");
  });

  it("drops zero hours", () => {
    expect(formatDuration(3 * DAY)).toBe("3 days");
  });

  it("shows hours under a day, minutes under an hour", () => {
    expect(formatDuration(5 * HOUR + 59 * MIN)).toBe("5 hours");
    expect(formatDuration(12 * MIN)).toBe("12 minutes");
  });

  it("never shows 0 minutes", () => {
    expect(formatDuration(10_000)).toBe("1 minute");
  });
});
