import { describe, expect, it } from "vitest";
import { formatCents } from "./money";

describe("formatCents", () => {
  it("formats whole and fractional dollars", () => {
    expect(formatCents(9000)).toBe("$90");
    expect(formatCents(9050)).toBe("$90.50");
    expect(formatCents(123456)).toBe("$1,234.56");
    expect(formatCents(0)).toBe("$0");
    expect(formatCents(-1500)).toBe("-$15");
  });
});
