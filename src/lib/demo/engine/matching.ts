/**
 * HomeRobo matching (issue #9). Pure ranking: the caller supplies the estimate
 * and a price function, so this module doesn't depend on calculator or pricing.
 */
import type {
  Listing,
  ListingFeature,
  Match,
  PriceBreakdown,
  SpaceEstimate,
  StorageNeeds,
} from "../types";

/** How many top matches get the "HomeRobo recommendation" badge. */
const RECOMMENDED_COUNT = 2;

/** Score weights (sum to 100). */
const WEIGHTS = { price: 40, distance: 35, fit: 25 } as const;

/** Capacity / required ratio range that counts as a perfect fit (modest spare room). */
const IDEAL_FIT = { min: 1.1, max: 1.6 } as const;
/** Ratio at which an oversized space's fit score reaches 0. */
const OVERSIZED_RATIO = 5;
/** Fit score for a space with no spare room at all (ratio 1.0). */
const TIGHT_FIT_SCORE = 0.8;
/** Added to distances so a 0-mile listing doesn't divide by zero and small gaps stay small. */
const DISTANCE_DAMPING_MILES = 0.5;

/** Features that read as adjectives before "storage", in display order. */
const STORAGE_ADJECTIVES: [ListingFeature, string][] = [
  ["ground_floor", "ground floor"],
  ["indoor", "indoor"],
  ["climate_controlled", "climate-controlled"],
  ["enclosed", "enclosed"],
  ["locked", "locked"],
];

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
 *
 * Score formula (each part is 0–1, then weighted and rounded to an integer):
 *   price    = cheapest total among matches / this total            × 40
 *   distance = (closest + 0.5) / (this distance + 0.5)              × 35
 *   fit      = 1 when capacityCuFt / requiredCuFt is within 1.1–1.6;
 *              0.8 → 1 between 1.0 and 1.1 (tight, no spare room);
 *              1 → 0 between 1.6 and 5 (oversized)                  × 25
 * Ties: lower total, then shorter distance, then id.
 */
export function findMatches(input: {
  listings: Listing[];
  needs: StorageNeeds;
  estimate: SpaceEstimate;
  priceFor: (listing: Listing) => PriceBreakdown;
}): Match[] {
  const { listings, needs, estimate, priceFor } = input;

  const candidates = listings
    .filter((listing) => fits(listing, needs, estimate))
    .map((listing) => ({ listing, price: priceFor(listing) }));
  if (candidates.length === 0) return [];

  const cheapest = Math.min(...candidates.map((c) => c.price.total));
  const closest = Math.min(...candidates.map((c) => c.listing.distanceMiles));

  const scored = candidates.map(({ listing, price }) => {
    const priceScore = price.total > 0 ? cheapest / price.total : 1;
    const distanceScore =
      (closest + DISTANCE_DAMPING_MILES) / (listing.distanceMiles + DISTANCE_DAMPING_MILES);
    const score = Math.round(
      WEIGHTS.price * priceScore +
        WEIGHTS.distance * distanceScore +
        WEIGHTS.fit * fitScore(listing, estimate),
    );
    return { listing, price, score: clamp(score, 0, 100) };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.price.total - b.price.total ||
      a.listing.distanceMiles - b.listing.distanceMiles ||
      (a.listing.id < b.listing.id ? -1 : a.listing.id > b.listing.id ? 1 : 0),
  );

  return scored.map(({ listing, price, score }, index) => {
    const reasons = reasonsFor(listing);
    return {
      listing,
      price,
      score,
      recommended: index < RECOMMENDED_COUNT,
      reasons,
      reasonText: reasons.map((r) => `${r}.`).join(" "),
    };
  });
}

function fits(listing: Listing, needs: StorageNeeds, estimate: SpaceEstimate): boolean {
  if (!listing.isActive) return false;
  if (listing.capacityCuFt < estimate.requiredCuFt) return false;
  if (listing.capacityBoxes < estimate.boxEquivalents) return false;
  // ISO dates compare correctly as strings.
  if (listing.availableFrom > needs.startDate || listing.availableTo < needs.endDate) return false;
  if (!listing.movingMethods.includes(needs.movingMethod)) return false;
  if (needs.maxPricePerMonth !== undefined && listing.pricePerMonth > needs.maxPricePerMonth) {
    return false;
  }
  if (needs.maxDistanceMiles !== undefined && listing.distanceMiles > needs.maxDistanceMiles) {
    return false;
  }
  if (needs.requiredFeatures?.some((f) => !listing.features.includes(f))) return false;
  return true;
}

function fitScore(listing: Listing, estimate: SpaceEstimate): number {
  if (estimate.requiredCuFt <= 0) return 1;
  const ratio = listing.capacityCuFt / estimate.requiredCuFt;
  if (ratio < IDEAL_FIT.min) {
    const t = (ratio - 1) / (IDEAL_FIT.min - 1);
    return TIGHT_FIT_SCORE + (1 - TIGHT_FIT_SCORE) * clamp(t, 0, 1);
  }
  if (ratio <= IDEAL_FIT.max) return 1;
  return clamp(1 - (ratio - IDEAL_FIT.max) / (OVERSIZED_RATIO - IDEAL_FIT.max), 0, 1);
}

function reasonsFor(listing: Listing): string[] {
  const reasons = [distancePhrase(listing.distanceMiles)];

  const adjectives = STORAGE_ADJECTIVES.filter(([f]) => listing.features.includes(f)).map(
    ([, label]) => label,
  );
  if (adjectives.length > 0) reasons.push(capitalize(`${adjectives.join(", ")} storage`));
  if (listing.features.includes("flexible_access")) reasons.push("Flexible access");

  // The listing already supports the student's method (filtered above), so any
  // non-self method on the listing means moving help is on offer.
  if (listing.movingMethods.some((m) => m !== "self_dropoff")) reasons.push("Moving available");

  reasons.push("Matches capacity requirements");
  return reasons;
}

/** 1.2 → "1.2 miles from campus"; 1 → "1 mile from campus". */
function distancePhrase(miles: number): string {
  const rounded = miles.toFixed(1);
  return rounded === "1.0" ? "1 mile from campus" : `${rounded} miles from campus`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
