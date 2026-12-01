/**
 * Pricing (issue #7). Pure functions; money in integer cents.
 */
import type { Cents, Listing, MovingOption, PriceBreakdown, StorageNeeds } from "../types";
import { notImplemented } from "./notImplemented";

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
  void listing;
  void needs;
  void movingOptions;
  return notImplemented("#7");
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
  void input;
  return notImplemented("#7");
}
