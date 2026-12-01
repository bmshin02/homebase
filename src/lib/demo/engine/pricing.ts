/**
 * Pricing (issue #7). Pure functions; money in integer cents.
 */
import { COMMISSION_RATE, DAYS_PER_MONTH } from "../config";
import type { Cents, Listing, MovingOption, PriceBreakdown, StorageNeeds } from "../types";
import { daysBetween } from "./dates";
import { roundCents } from "./money";

/**
 * Prices a booking of `listing` for `needs`.
 * - months = days between needs.startDate and needs.endDate / DAYS_PER_MONTH (prorated by day, 2 decimals).
 * - storage = listing.pricePerMonth × months.
 * - moving = round trip (2 × priceOneWay) of needs.movingMethod from `movingOptions`.
 * - commission = COMMISSION_RATE × storage.
 * - total = storage + moving + commission.
 * - hostPayout = storage, plus moving when the method is "host_pickup" (the host does the driving).
 * All amounts rounded to whole cents; total always equals the sum of its parts.
 */
export function priceBooking(
  listing: Listing,
  needs: StorageNeeds,
  movingOptions: MovingOption[],
): PriceBreakdown {
  const days = daysBetween(needs.startDate, needs.endDate);
  const months = days > 0 ? Math.round((days / DAYS_PER_MONTH) * 100) / 100 : 0;

  const option = movingOptions.find((o) => o.method === needs.movingMethod);
  if (!option) {
    throw new Error(`No moving option for method "${needs.movingMethod}"`);
  }

  const storage = roundCents(listing.pricePerMonth * months);
  const moving = roundCents(2 * option.priceOneWay);
  const commission = roundCents(COMMISSION_RATE * storage);
  const total = storage + moving + commission;
  const hostPayout = needs.movingMethod === "host_pickup" ? storage + moving : storage;

  return { months, storage, moving, commission, total, hostPayout };
}

/**
 * Become a Host earnings calculator and Host 01 demo step.
 * gross = capacityBoxes × ratePerBoxPerMonth × months × occupancyPct/100, rounded to cents.
 */
export function estimateHostEarnings(input: {
  capacityBoxes: number;
  ratePerBoxPerMonth: Cents;
  months: number;
  occupancyPct?: number; // default 100
}): Cents {
  const { capacityBoxes, ratePerBoxPerMonth, months, occupancyPct = 100 } = input;
  const gross = roundCents((capacityBoxes * ratePerBoxPerMonth * months * occupancyPct) / 100);
  return Math.max(0, gross);
}
