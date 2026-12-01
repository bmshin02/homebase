/**
 * HomeRobo matching (issue #9). Pure ranking: the caller supplies the estimate
 * and a price function, so this module doesn't depend on calculator or pricing.
 */
import type { Listing, Match, PriceBreakdown, SpaceEstimate, StorageNeeds } from "../types";
import { notImplemented } from "./notImplemented";

/**
 * Returns listings that fit, best first.
 * Filter out: inactive listings; capacity below the estimate (capacityCuFt < requiredCuFt
 * or capacityBoxes < boxEquivalents); availability not covering startDate..endDate; moving
 * method not supported; over needs.maxPricePerMonth / needs.maxDistanceMiles; missing any
 * needs.requiredFeatures.
 * Score 0–100 from fit (spare capacity, not wildly oversized), total price and distance.
 * Mark the top 2 (or fewer) as `recommended`.
 * Reasons: distance ("1.2 miles from campus"), notable features ("Ground floor, enclosed
 * storage", "Indoor climate-controlled option"), "moving available" when relevant, and
 * "Matches capacity requirements". reasonText joins them as sentences.
 */
export function findMatches(input: {
  listings: Listing[];
  needs: StorageNeeds;
  estimate: SpaceEstimate;
  priceFor: (listing: Listing) => PriceBreakdown;
}): Match[] {
  void input;
  return notImplemented("#9");
}
