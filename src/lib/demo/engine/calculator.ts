/**
 * HomeRobo space calculator (issue #8). Deterministic; no network.
 */
import type { SizeCategory, SpaceEstimate, StorageNeeds } from "../types";
import { notImplemented } from "./notImplemented";

/**
 * Estimates the space a student needs.
 * - itemsCuFt = Σ boxes (BOX_SPECS L×W×H / 1728) + Σ large items (LARGE_ITEM_CU_FT), 1 decimal.
 * - requiredCuFt = itemsCuFt × (1 + PACKING_BUFFER), 1 decimal.
 * - boxEquivalents = ceil(itemsCuFt / medium box cu ft).
 * - sizeCategory from SIZE_CATEGORY_MAX_CU_FT on requiredCuFt.
 * - days = daysBetween(startDate, endDate), 0 if end is before start; months = days / DAYS_PER_MONTH, 2 decimals.
 */
export function estimateSpace(needs: StorageNeeds): SpaceEstimate {
  void needs;
  return notImplemented("#8");
}

/** "half_room" → "Half room". */
export function sizeCategoryLabel(category: SizeCategory): string {
  void category;
  return notImplemented("#8");
}
