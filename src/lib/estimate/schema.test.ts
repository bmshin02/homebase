import { describe, expect, it } from "vitest";
import {
  ESTIMATE_OUTPUT_SCHEMA,
  LARGE_ITEM_KINDS,
  MAX_TEXT_LENGTH,
  parseModelEstimate,
  toEstimateResponse,
  validateEstimateRequest,
} from "./schema";

const valid = {
  boxes: { small: 2, medium: 6, large: 1 },
  largeItems: [
    { kind: "suitcase", quantity: 2 },
    { kind: "mini_fridge", quantity: 1 },
  ],
  customItems: [{ label: "Guitar case", quantity: 1, lengthIn: 42, widthIn: 16, heightIn: 6 }],
  notes: "Assumed clothes fit in 4 medium boxes.",
};

describe("validateEstimateRequest", () => {
  it("accepts and trims text", () => {
    expect(validateEstimateRequest({ text: "  6 boxes  " })).toEqual({ ok: true, text: "6 boxes" });
  });

  it("rejects empty, missing, non-string and too-long text", () => {
    expect(validateEstimateRequest({ text: "   " }).ok).toBe(false);
    expect(validateEstimateRequest({}).ok).toBe(false);
    expect(validateEstimateRequest({ text: 6 }).ok).toBe(false);
    expect(validateEstimateRequest(null).ok).toBe(false);
    expect(validateEstimateRequest(["6 boxes"]).ok).toBe(false);
    expect(validateEstimateRequest({ text: "x".repeat(MAX_TEXT_LENGTH + 1) }).ok).toBe(false);
    expect(validateEstimateRequest({ text: "x".repeat(MAX_TEXT_LENGTH) }).ok).toBe(true);
  });
});

describe("parseModelEstimate", () => {
  it("accepts valid output", () => {
    expect(parseModelEstimate(valid)).toEqual(valid);
  });

  it("rejects missing or mistyped fields", () => {
    expect(parseModelEstimate(null)).toBeNull();
    expect(parseModelEstimate("{}")).toBeNull();
    expect(parseModelEstimate({ ...valid, boxes: undefined })).toBeNull();
    expect(parseModelEstimate({ ...valid, boxes: { small: 1, medium: 2 } })).toBeNull();
    expect(parseModelEstimate({ ...valid, boxes: { small: 1, medium: "2", large: 0 } })).toBeNull();
    expect(parseModelEstimate({ ...valid, largeItems: "suitcase" })).toBeNull();
    expect(parseModelEstimate({ ...valid, largeItems: [{ kind: "suitcase" }] })).toBeNull();
    expect(parseModelEstimate({ ...valid, customItems: [{ label: "Guitar", quantity: 1 }] })).toBeNull();
    expect(parseModelEstimate({ ...valid, notes: 5 })).toBeNull();
  });

  it("rejects unknown large item kinds", () => {
    expect(parseModelEstimate({ ...valid, largeItems: [{ kind: "piano", quantity: 1 }] })).toBeNull();
  });

  it("rejects non-finite numbers", () => {
    expect(parseModelEstimate({ ...valid, boxes: { small: NaN, medium: 0, large: 0 } })).toBeNull();
  });

  it("clamps quantities to 0–200 and rounds them", () => {
    const parsed = parseModelEstimate({
      ...valid,
      boxes: { small: -3, medium: 500, large: 2.6 },
      largeItems: [{ kind: "bike", quantity: 1000 }],
      customItems: [{ label: "Shelf", quantity: -1, lengthIn: 0, widthIn: 500, heightIn: 12 }],
    });
    expect(parsed?.boxes).toEqual({ small: 0, medium: 200, large: 3 });
    expect(parsed?.largeItems).toEqual([{ kind: "bike", quantity: 200 }]);
    expect(parsed?.customItems[0]).toMatchObject({ quantity: 0, lengthIn: 1, widthIn: 120, heightIn: 12 });
  });

  it("treats missing notes as empty", () => {
    const { notes: _notes, ...withoutNotes } = valid;
    void _notes;
    expect(parseModelEstimate(withoutNotes)?.notes).toBe("");
  });
});

describe("toEstimateResponse", () => {
  it("builds needs and items with cu ft from config", () => {
    const res = toEstimateResponse(parseModelEstimate(valid)!, "ai");
    expect(res.source).toBe("ai");
    expect(res.needs).toEqual({
      boxes: { small: 2, medium: 6, large: 1 },
      largeItems: { suitcase: 2, mini_fridge: 1 },
      customBoxes: [{ label: "Guitar case", lengthIn: 42, widthIn: 16, heightIn: 6, count: 1 }],
    });
    expect(res.items).toEqual([
      { name: "Small box", quantity: 2, cuFt: 2.7 },
      { name: "Medium box", quantity: 6, cuFt: 18 },
      { name: "Large box", quantity: 1, cuFt: 4.5 },
      { name: "Suitcase", quantity: 2, cuFt: 8 },
      { name: "Mini fridge", quantity: 1, cuFt: 6 },
      { name: "Guitar case", quantity: 1, cuFt: 2.3 },
    ]);
    expect(res.notes).toBe(valid.notes);
  });

  it("merges duplicate kinds and drops zero quantities", () => {
    const res = toEstimateResponse(
      {
        boxes: { small: 0, medium: 0, large: 0 },
        largeItems: [
          { kind: "lamp", quantity: 1 },
          { kind: "lamp", quantity: 2 },
          { kind: "tv", quantity: 0 },
        ],
        customItems: [{ label: "Nothing", quantity: 0, lengthIn: 10, widthIn: 10, heightIn: 10 }],
        notes: "",
      },
      "ai",
    );
    expect(res.needs.largeItems).toEqual({ lamp: 3 });
    expect(res.needs.customBoxes).toBeUndefined();
    expect(res.items).toEqual([{ name: "Lamp", quantity: 3, cuFt: 6 }]);
    expect(res.notes).toBeUndefined();
  });
});

describe("ESTIMATE_OUTPUT_SCHEMA", () => {
  it("lists every large item kind and closes every object", () => {
    expect(ESTIMATE_OUTPUT_SCHEMA.properties.largeItems.items.properties.kind.enum).toEqual(LARGE_ITEM_KINDS);
    expect(ESTIMATE_OUTPUT_SCHEMA.additionalProperties).toBe(false);
    expect(ESTIMATE_OUTPUT_SCHEMA.properties.boxes.additionalProperties).toBe(false);
    expect(ESTIMATE_OUTPUT_SCHEMA.properties.customItems.items.additionalProperties).toBe(false);
  });
});
