/**
 * Demo engine settings. Defaults until the team decides (issue #4).
 * Change values here, not in engine code.
 */
import type { BoxSize, DemoAccount, LargeItemKind, MovingOption } from "./types";

/** Split platform fees on storage, excluding moving. */
export const STUDENT_FEE_RATE = 0.08;
export const HOMEOWNER_FEE_RATE = 0.06;

/** Host payout split: released after the midpoint check-in, then after retrieval + dispute window. */
export const PAYOUT_SPLIT = { midpoint: 0.4, final: 0.6 } as const;

/**
 * Cancellation and refund policy (issue #26), applied by `settleCancellation` in
 * engine/payouts.ts:
 * - Before payment (requested, accepted, signed): nothing was charged, nothing moves.
 * - Paid, before move-in: full refund, HomeBase's commission included; both payouts cancelled.
 * - After move-in, before the midpoint check-in: the host is paid for the days used, up to
 *   CANCEL_HOST_SHARE_CAP of their payout (the 40% midpoint payout), released at once.
 * - After the midpoint check-in: the host keeps the 40% already released (no clawback).
 * In both moved-in cases the 60% final payout is cancelled (it is only for completed stays),
 * HomeBase keeps its commission on the days used, and a drop-off trip already made by
 * movers is spent. The student gets everything else back.
 */
export const CANCEL_HOST_SHARE_CAP = PAYOUT_SPLIT.midpoint;
/** After move-in, refund HomeBase's commission on the unused days. */
export const CANCEL_REFUND_UNUSED_COMMISSION = true;
/** After move-in, refund the return moving trip (it hasn't happened). */
export const CANCEL_REFUND_RETURN_TRIP = true;

/** Deadlines, in hours. */
export const HOST_RESPONSE_HOURS = 18;
export const CHECK_IN_WINDOW_HOURS = 48; // after the booking midpoint
export const DISPUTE_WINDOW_HOURS = 48; // after retrieval

/** Days in a billing month, for proration. */
export const DAYS_PER_MONTH = 30;

/** Moving options. Prices are one way, in cents; a booking pays the round trip (×2). */
export const MOVING_OPTIONS: MovingOption[] = [
  {
    method: "self_dropoff",
    label: "Drop off yourself",
    description: "Bring your boxes at a time you agree with the host.",
    priceOneWay: 0,
  },
  {
    method: "host_pickup",
    label: "Host pickup",
    description: "Your host collects from your dorm with their own car.",
    priceOneWay: 3500,
  },
  {
    method: "partner_movers",
    label: "Partner movers",
    description: "A moving partner picks up and delivers on a scheduled slot.",
    priceOneWay: 6000,
  },
];

/** Box presets, in inches (L × W × H). */
export const BOX_SPECS: Record<BoxSize, { lengthIn: number; widthIn: number; heightIn: number }> = {
  small: { lengthIn: 16, widthIn: 12, heightIn: 12 }, // ≈1.3 cu ft
  medium: { lengthIn: 18, widthIn: 18, heightIn: 16 }, // ≈3.0 cu ft
  large: { lengthIn: 24, widthIn: 18, heightIn: 18 }, // ≈4.5 cu ft
};

/** Approximate volume of large items, in cubic feet. */
export const LARGE_ITEM_CU_FT: Record<LargeItemKind, number> = {
  suitcase: 4,
  mini_fridge: 6,
  bike: 15,
  desk_chair: 10,
  lamp: 2,
  tv: 5,
  rug: 3,
  mattress_topper: 6,
};

/** Extra space for stacking and access, as a fraction of item volume. */
export const PACKING_BUFFER = 0.2;

/** Upper bounds (required cu ft) for each size category; anything larger is a garage bay. */
export const SIZE_CATEGORY_MAX_CU_FT = {
  small_closet: 50,
  half_room: 150,
  full_room: 400,
} as const;

/**
 * Demo sign-in accounts (no real auth). The emails use a made-up domain and the
 * password is shown on /sign-in, so anyone can try either side.
 */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: "student", email: "alex@homebase.demo", password: "homebase" },
  { role: "homeowner", email: "maria@homebase.demo", password: "homebase" },
];
