import type { Cents } from "../types";

/** Formats cents as US dollars: 9000 → "$90", 9050 → "$90.50". */
export function formatCents(amount: Cents): string {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(Math.round(amount));
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  const cents = abs % 100;
  return `${sign}$${dollars}${cents ? `.${String(cents).padStart(2, "0")}` : ""}`;
}

/** Rounds a fractional cent amount to a whole cent. */
export function roundCents(amount: number): Cents {
  return Math.round(amount);
}
