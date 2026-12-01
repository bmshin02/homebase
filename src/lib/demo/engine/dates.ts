import type { ISODate, ISODateTime } from "../types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** "2027-06-15" → "2027-06-15T00:00:00.000Z" (start of that day, UTC). */
export function startOfDay(date: ISODate): ISODateTime {
  return new Date(`${date}T00:00:00.000Z`).toISOString();
}

/** "2027-06-15T17:00:00.000Z" → "2027-06-15". */
export function toISODate(at: ISODateTime): ISODate {
  return at.slice(0, 10);
}

export function addHours(at: ISODateTime, hours: number): ISODateTime {
  return new Date(new Date(at).getTime() + hours * HOUR).toISOString();
}

export function addDays(at: ISODateTime, days: number): ISODateTime {
  return new Date(new Date(at).getTime() + days * DAY).toISOString();
}

/** Whole days from `start` to `end` (calendar dates). Negative if end is before start. */
export function daysBetween(start: ISODate, end: ISODate): number {
  return Math.round((new Date(startOfDay(end)).getTime() - new Date(startOfDay(start)).getTime()) / DAY);
}

/** Hours from `from` to `to` (can be negative or fractional). */
export function hoursBetween(from: ISODateTime, to: ISODateTime): number {
  return (new Date(to).getTime() - new Date(from).getTime()) / HOUR;
}

/** The moment halfway between two calendar dates. */
export function midpointOf(start: ISODate, end: ISODate): ISODateTime {
  const a = new Date(startOfDay(start)).getTime();
  const b = new Date(startOfDay(end)).getTime();
  return new Date(a + (b - a) / 2).toISOString();
}

export function isBefore(a: ISODateTime, b: ISODateTime): boolean {
  return new Date(a).getTime() < new Date(b).getTime();
}

/** Share of the span [start, end] that has passed at `now`, clamped to 0–100. */
export function percentBetween(start: ISODateTime, end: ISODateTime, now: ISODateTime): number {
  const a = new Date(start).getTime();
  const b = new Date(end).getTime();
  const t = new Date(now).getTime();
  if (b <= a) return t >= b ? 100 : 0;
  return Math.min(100, Math.max(0, Math.round(((t - a) / (b - a)) * 100)));
}
