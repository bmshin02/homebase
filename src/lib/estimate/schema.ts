/**
 * HomeRobo AI estimator (#29): request validation, the fixed JSON schema Claude
 * answers with, a validator for that answer, and the mapping to `EstimateResponse`.
 *
 * Both the Claude path and the rule-based fallback produce a `ParsedEstimate`,
 * and `toEstimateResponse` turns it into the API response, so the two paths
 * always return the same shape and the same cubic-foot numbers.
 */
import { BOX_SPECS, LARGE_ITEM_CU_FT } from "@/lib/demo/config";
import type { BoxSize, CustomBox, EstimateResponse, LargeItemKind } from "@/lib/demo/types";

export const MAX_TEXT_LENGTH = 1000;
export const MAX_QUANTITY = 200;
/** Custom item dimensions are clamped to this range, in inches. */
export const MIN_DIMENSION_IN = 1;
export const MAX_DIMENSION_IN = 120;
const MAX_LABEL_LENGTH = 60;
const MAX_NOTES_LENGTH = 300;

export const BOX_SIZES: BoxSize[] = ["small", "medium", "large"];
export const LARGE_ITEM_KINDS = Object.keys(LARGE_ITEM_CU_FT) as LargeItemKind[];

export const BOX_LABELS: Record<BoxSize, string> = {
  small: "Small box",
  medium: "Medium box",
  large: "Large box",
};

export const LARGE_ITEM_LABELS: Record<LargeItemKind, string> = {
  suitcase: "Suitcase",
  mini_fridge: "Mini fridge",
  bike: "Bike",
  desk_chair: "Desk chair",
  lamp: "Lamp",
  tv: "TV",
  rug: "Rug",
  mattress_topper: "Mattress topper",
};

/** Intermediate estimate shared by the Claude path and the fallback. */
export interface ParsedEstimate {
  boxes: Record<BoxSize, number>;
  largeItems: { kind: LargeItemKind; quantity: number }[];
  customItems: { label: string; quantity: number; lengthIn: number; widthIn: number; heightIn: number }[];
  notes: string;
}

/**
 * JSON schema for Claude's structured output (`output_config.format`).
 * Mirrors `ParsedEstimate`. Every object is closed and every field required,
 * as structured outputs expect; ranges are enforced by `parseModelEstimate`.
 */
export const ESTIMATE_OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["boxes", "largeItems", "customItems", "notes"],
  properties: {
    boxes: {
      type: "object",
      description: "Counts of standard moving boxes the belongings fit in.",
      additionalProperties: false,
      required: ["small", "medium", "large"],
      properties: {
        small: { type: "integer", description: "16x12x12 in boxes (books, kitchen items)." },
        medium: { type: "integer", description: "18x18x16 in boxes (clothes, shoes, general items)." },
        large: { type: "integer", description: "24x18x18 in boxes (bedding, pillows, bulky soft items)." },
      },
    },
    largeItems: {
      type: "array",
      description: "Items stored as they are, not in a box.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "quantity"],
        properties: {
          kind: { type: "string", enum: LARGE_ITEM_KINDS },
          quantity: { type: "integer" },
        },
      },
    },
    customItems: {
      type: "array",
      description: "Anything that is neither a box nor a known large item, with approximate outer dimensions.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["label", "quantity", "lengthIn", "widthIn", "heightIn"],
        properties: {
          label: { type: "string" },
          quantity: { type: "integer" },
          lengthIn: { type: "number" },
          widthIn: { type: "number" },
          heightIn: { type: "number" },
        },
      },
    },
    notes: { type: "string", description: "One or two short sentences for the student, or an empty string." },
  },
} as const;

// ---------- request ----------

export type EstimateRequestCheck = { ok: true; text: string } | { ok: false; error: string };

/** Checks a parsed JSON body against `EstimateRequest`. */
export function validateEstimateRequest(body: unknown): EstimateRequestCheck {
  if (!isRecord(body) || typeof body.text !== "string") {
    return { ok: false, error: 'Send JSON like { "text": "2 suitcases, 6 boxes" }.' };
  }
  const text = body.text.trim();
  if (text.length === 0) return { ok: false, error: "Describe what you want to store." };
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: `Keep the list under ${MAX_TEXT_LENGTH} characters.` };
  }
  return { ok: true, text };
}

// ---------- model output ----------

/**
 * Validates Claude's JSON answer. Returns null when a field is missing or has
 * the wrong type, or the item kind is unknown. Quantities are rounded and
 * clamped to 0–MAX_QUANTITY; dimensions to MIN/MAX_DIMENSION_IN.
 */
export function parseModelEstimate(value: unknown): ParsedEstimate | null {
  if (!isRecord(value)) return null;
  const { boxes, largeItems, customItems, notes } = value;
  if (!isRecord(boxes) || !Array.isArray(largeItems) || !Array.isArray(customItems)) return null;
  if (notes !== undefined && typeof notes !== "string") return null;

  const parsedBoxes = {} as Record<BoxSize, number>;
  for (const size of BOX_SIZES) {
    if (!isNumber(boxes[size])) return null;
    parsedBoxes[size] = clampQuantity(boxes[size]);
  }

  const parsedLarge: ParsedEstimate["largeItems"] = [];
  for (const item of largeItems) {
    if (!isRecord(item) || typeof item.kind !== "string" || !isNumber(item.quantity)) return null;
    if (!LARGE_ITEM_KINDS.includes(item.kind as LargeItemKind)) return null;
    parsedLarge.push({ kind: item.kind as LargeItemKind, quantity: clampQuantity(item.quantity) });
  }

  const parsedCustom: ParsedEstimate["customItems"] = [];
  for (const item of customItems) {
    if (
      !isRecord(item) ||
      typeof item.label !== "string" ||
      !isNumber(item.quantity) ||
      !isNumber(item.lengthIn) ||
      !isNumber(item.widthIn) ||
      !isNumber(item.heightIn)
    ) {
      return null;
    }
    parsedCustom.push({
      label: item.label.trim().slice(0, MAX_LABEL_LENGTH) || "Item",
      quantity: clampQuantity(item.quantity),
      lengthIn: clampDimension(item.lengthIn),
      widthIn: clampDimension(item.widthIn),
      heightIn: clampDimension(item.heightIn),
    });
  }

  return {
    boxes: parsedBoxes,
    largeItems: parsedLarge,
    customItems: parsedCustom,
    notes: (notes ?? "").trim().slice(0, MAX_NOTES_LENGTH),
  };
}

// ---------- response ----------

/** Builds the API response. Merges duplicate kinds, drops zero quantities, computes cu ft from config. */
export function toEstimateResponse(estimate: ParsedEstimate, source: EstimateResponse["source"]): EstimateResponse {
  const items: EstimateResponse["items"] = [];

  const boxes = {} as Record<BoxSize, number>;
  for (const size of BOX_SIZES) {
    const quantity = clampQuantity(estimate.boxes[size] ?? 0);
    boxes[size] = quantity;
    if (quantity > 0) {
      const { lengthIn, widthIn, heightIn } = BOX_SPECS[size];
      items.push({ name: BOX_LABELS[size], quantity, cuFt: cuFt(quantity, lengthIn, widthIn, heightIn) });
    }
  }

  const largeItems: Partial<Record<LargeItemKind, number>> = {};
  for (const { kind, quantity } of estimate.largeItems) {
    largeItems[kind] = clampQuantity((largeItems[kind] ?? 0) + quantity);
  }
  for (const kind of LARGE_ITEM_KINDS) {
    const quantity = largeItems[kind];
    if (quantity === undefined) continue;
    if (quantity === 0) {
      delete largeItems[kind];
      continue;
    }
    items.push({ name: LARGE_ITEM_LABELS[kind], quantity, cuFt: round1(quantity * LARGE_ITEM_CU_FT[kind]) });
  }

  const customBoxes: CustomBox[] = [];
  for (const item of estimate.customItems) {
    const count = clampQuantity(item.quantity);
    if (count === 0) continue;
    const lengthIn = clampDimension(item.lengthIn);
    const widthIn = clampDimension(item.widthIn);
    const heightIn = clampDimension(item.heightIn);
    customBoxes.push({ label: item.label, lengthIn, widthIn, heightIn, count });
    items.push({ name: item.label, quantity: count, cuFt: cuFt(count, lengthIn, widthIn, heightIn) });
  }

  const response: EstimateResponse = {
    source,
    items,
    needs: { boxes, largeItems, ...(customBoxes.length > 0 ? { customBoxes } : {}) },
  };
  if (estimate.notes) response.notes = estimate.notes;
  return response;
}

// ---------- helpers ----------

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_QUANTITY, Math.max(0, Math.round(value)));
}

function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return MIN_DIMENSION_IN;
  return Math.min(MAX_DIMENSION_IN, Math.max(MIN_DIMENSION_IN, round1(value)));
}

/** Line total in cu ft (quantity × L×W×H / 1728), 1 decimal. */
function cuFt(quantity: number, lengthIn: number, widthIn: number, heightIn: number): number {
  return round1((quantity * lengthIn * widthIn * heightIn) / 1728);
}

function round1(value: number): number {
  return Math.round(Number((value * 10).toPrecision(12))) / 10;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
