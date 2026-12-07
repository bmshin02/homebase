/**
 * Pricing (issue #7). Pure functions; money in integer cents.
 */
import { DAYS_PER_MONTH, HOMEOWNER_FEE_RATE, STUDENT_FEE_RATE } from "../config";
import type { Cents, Listing, MovingOption, PriceBreakdown, StorageNeeds } from "../types";
import { daysBetween } from "./dates";
import { roundCents } from "./money";

/**
 * Prices a booking of `listing` for `needs`.
 * - months = days between needs.startDate and needs.endDate / DAYS_PER_MONTH (prorated by day, 2 decimals).
 * - storage = listing.pricePerMonth × months.
 * - moving = round trip (2 × priceOneWay) of needs.movingMethod from `movingOptions`.
 * - commission and homeownerFee are independently rounded fees on storage.
 * - total = storage + moving + commission.
 * - hostPayout = storage minus the homeowner fee, plus moving when the host drives.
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
  const commission = roundCents(STUDENT_FEE_RATE * storage);
  const homeownerFee = roundCents(HOMEOWNER_FEE_RATE * storage);
  const total = storage + moving + commission;
  const hostPayout = storage - homeownerFee + (needs.movingMethod === "host_pickup" ? moving : 0);

  return { months, storage, moving, commission, homeownerFee, total, hostPayout };
}

/**
 * Become a Host earnings calculator and Host 01 demo step.
 * Estimate net storage earnings after the homeowner fee.
 */
export function estimateHostEarnings(input: {
  capacityBoxes: number;
  ratePerBoxPerMonth: Cents;
  months: number;
  occupancyPct?: number; // default 100
}): Cents {
  const { capacityBoxes, ratePerBoxPerMonth, months, occupancyPct = 100 } = input;
  const gross = roundCents((capacityBoxes * ratePerBoxPerMonth * months * occupancyPct) / 100);
  return netHomeownerStorage(Math.max(0, gross));
}

export function netHomeownerStorage(storage: Cents): Cents {
  return storage - roundCents(storage * HOMEOWNER_FEE_RATE);
}
