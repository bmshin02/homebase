/**
 * HomeRobo space calculator (issue #8). Deterministic; no network.
 */
import {
  BOX_SPECS,
  DAYS_PER_MONTH,
  LARGE_ITEM_CU_FT,
  PACKING_BUFFER,
  SIZE_CATEGORY_MAX_CU_FT,
} from "../config";
import type { BoxSize, LargeItemKind, SizeCategory, SpaceEstimate, StorageNeeds } from "../types";
import { daysBetween } from "./dates";

const CUBIC_INCHES_PER_CUBIC_FOOT = 12 * 12 * 12;

/** Rounds to `decimals` places, first trimming float noise (e.g. 33.599999999999994 → 33.6). */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(Number((value * factor).toPrecision(12))) / factor;
}

/** Counts below 0 (or not a finite number) count as 0. */
function safeCount(count: number | undefined): number {
  return typeof count === "number" && Number.isFinite(count) && count > 0 ? count : 0;
}

function boxCuFt(size: BoxSize): number {
  const { lengthIn, widthIn, heightIn } = BOX_SPECS[size];
  return (lengthIn * widthIn * heightIn) / CUBIC_INCHES_PER_CUBIC_FOOT;
}

function categoryFor(requiredCuFt: number): SizeCategory {
  if (requiredCuFt <= SIZE_CATEGORY_MAX_CU_FT.small_closet) return "small_closet";
  if (requiredCuFt <= SIZE_CATEGORY_MAX_CU_FT.half_room) return "half_room";
  if (requiredCuFt <= SIZE_CATEGORY_MAX_CU_FT.full_room) return "full_room";
  return "garage_bay";
}

/**
 * Estimates the space a student needs.
 * - itemsCuFt = Σ boxes (BOX_SPECS L×W×H / 1728) + Σ large items (LARGE_ITEM_CU_FT)
 *   + Σ custom boxes (count × L×W×H / 1728), 1 decimal.
 * - requiredCuFt = itemsCuFt × (1 + PACKING_BUFFER), 1 decimal.
 * - boxEquivalents = ceil(itemsCuFt / medium box cu ft).
 * - sizeCategory from SIZE_CATEGORY_MAX_CU_FT on requiredCuFt.
 * - days = daysBetween(startDate, endDate), 0 if end is before start; months = days / DAYS_PER_MONTH, 2 decimals.
 */
export function estimateSpace(needs: StorageNeeds): SpaceEstimate {
  let rawCuFt = 0;
  for (const size of Object.keys(BOX_SPECS) as BoxSize[]) {
    rawCuFt += safeCount(needs.boxes?.[size]) * boxCuFt(size);
  }
  for (const kind of Object.keys(LARGE_ITEM_CU_FT) as LargeItemKind[]) {
    rawCuFt += safeCount(needs.largeItems?.[kind]) * LARGE_ITEM_CU_FT[kind];
  }
  for (const box of needs.customBoxes ?? []) {
    rawCuFt +=
      (safeCount(box.count) * safeCount(box.lengthIn) * safeCount(box.widthIn) * safeCount(box.heightIn)) /
      CUBIC_INCHES_PER_CUBIC_FOOT;
  }

  const itemsCuFt = roundTo(rawCuFt, 1);
  const requiredCuFt = roundTo(itemsCuFt * (1 + PACKING_BUFFER), 1);
  // Trim float noise before ceil so e.g. 6.000000000000001 doesn't become 7.
  const boxEquivalents = Math.ceil(roundTo(itemsCuFt / boxCuFt("medium"), 6));
  const days = Math.max(0, daysBetween(needs.startDate, needs.endDate));
  const months = roundTo(days / DAYS_PER_MONTH, 2);

  return {
    itemsCuFt,
    requiredCuFt,
    boxEquivalents,
    sizeCategory: categoryFor(requiredCuFt),
    days,
    months,
  };
}

const SIZE_CATEGORY_LABELS: Record<SizeCategory, string> = {
  small_closet: "Small closet",
  half_room: "Half room",
  full_room: "Full room",
  garage_bay: "Garage bay",
};

/** "half_room" → "Half room". */
export function sizeCategoryLabel(category: SizeCategory): string {
  return SIZE_CATEGORY_LABELS[category];
}
