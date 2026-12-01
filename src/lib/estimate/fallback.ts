/**
 * Rule-based estimator (#29). Used when ANTHROPIC_API_KEY is not set or the
 * Claude call fails, so the estimator never breaks the demo. Deterministic.
 *
 * Splits the list on commas, "and", "&", "+", ";" and new lines, then finds
 * known item names in each part and the quantity just before them
 * ("6 boxes", "two suitcases", "a mini fridge", "suitcase x2"). Plain "boxes"
 * count as medium. Parts with no known item are listed in `notes`.
 */
import type { BoxSize, EstimateResponse, LargeItemKind } from "@/lib/demo/types";
import { clampQuantity, toEstimateResponse, type ParsedEstimate } from "./schema";

type Target = { box: BoxSize } | { kind: LargeItemKind };

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  single: 1,
  two: 2,
  pair: 2,
  couple: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  dozen: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
};

const SIZE_WORDS: Record<string, BoxSize> = {
  small: "small",
  little: "small",
  medium: "medium",
  large: "large",
  big: "large",
  huge: "large",
};

/** Longest names first so "mini fridge" wins over "fridge" and "desk chair" over "chair". */
const ITEM_PATTERNS: { pattern: string; target: Target | "box" }[] = [
  { pattern: "mattress[\\s-]+toppers?|mattress[\\s-]+pads?|toppers?", target: { kind: "mattress_topper" } },
  { pattern: "mini[\\s-]*fridges?|fridges?|refrigerators?", target: { kind: "mini_fridge" } },
  { pattern: "(?:desk|office|gaming)[\\s-]+chairs?|chairs?", target: { kind: "desk_chair" } },
  { pattern: "suitcases?|luggage|duffel(?:\\s+bags?)?s?", target: { kind: "suitcase" } },
  { pattern: "bikes?|bicycles?", target: { kind: "bike" } },
  { pattern: "(?:floor|desk)[\\s-]+lamps?|lamps?", target: { kind: "lamp" } },
  { pattern: "tvs?|televisions?", target: { kind: "tv" } },
  { pattern: "rugs?|carpets?", target: { kind: "rug" } },
  {
    pattern:
      "(?:(?:small|little|medium|large|big|huge)[\\s-]+)?(?:(?:moving|cardboard|storage|plastic)[\\s-]+)?(?:box(?:es)?|bins?|totes?|crates?)",
    target: "box",
  },
];

const ITEM_RE = new RegExp(`\\b(?:${ITEM_PATTERNS.map((p) => `(${p.pattern})`).join("|")})\\b`, "gi");
const QUANTITY_RE = new RegExp(`\\b(?:(\\d{1,3})x?|(${Object.keys(NUMBER_WORDS).join("|")}))\\b`, "gi");
const SUFFIX_QUANTITY_RE = /^\s*[x×]\s*(\d{1,3})\b/i;
const SEPARATOR_RE = /\s*(?:,|;|\n|\+|&|\band\b|\bplus\b)\s*/i;

function targetFor(match: RegExpExecArray): Target {
  const index = match.slice(1).findIndex((group) => group !== undefined);
  const target = ITEM_PATTERNS[index].target;
  if (target !== "box") return target;
  const sizeWord = match[0].toLowerCase().split(/[\s-]+/)[0];
  return { box: SIZE_WORDS[sizeWord] ?? "medium" };
}

/** The last quantity in `prefix` ("6 ", "a couple of "), or 1 if there is none. */
function quantityBefore(prefix: string): number {
  let quantity = 1;
  for (const match of prefix.matchAll(QUANTITY_RE)) {
    quantity = match[1] !== undefined ? Number(match[1]) : NUMBER_WORDS[match[2].toLowerCase()];
  }
  return quantity;
}

/** Parses free text into the shared estimate shape. */
export function parseFallback(text: string): ParsedEstimate {
  const boxes: Record<BoxSize, number> = { small: 0, medium: 0, large: 0 };
  const large = new Map<LargeItemKind, number>();
  const unknown: string[] = [];

  for (const part of text.split(SEPARATOR_RE)) {
    const segment = part.trim();
    if (!/[a-z]/i.test(segment)) continue;

    let found = false;
    let lastEnd = 0;
    for (const match of segment.matchAll(ITEM_RE)) {
      found = true;
      const start = match.index ?? 0;
      const end = start + match[0].length;
      const suffix = SUFFIX_QUANTITY_RE.exec(segment.slice(end));
      const quantity = suffix ? Number(suffix[1]) : quantityBefore(segment.slice(lastEnd, start));
      lastEnd = end + (suffix ? suffix[0].length : 0);

      const target = targetFor(match);
      if ("box" in target) boxes[target.box] = clampQuantity(boxes[target.box] + quantity);
      else large.set(target.kind, clampQuantity((large.get(target.kind) ?? 0) + quantity));
    }
    if (!found) unknown.push(segment.replace(/\s+/g, " ").slice(0, 40));
  }

  const notes = ["Estimated from common item names (AI estimate unavailable)."];
  if (unknown.length > 0) {
    const shown = unknown.slice(0, 5).join(", ");
    notes.push(`Not recognized: ${shown}${unknown.length > 5 ? ", …" : ""}. Add them as custom boxes.`);
  }

  return {
    boxes,
    largeItems: [...large].map(([kind, quantity]) => ({ kind, quantity })),
    customItems: [],
    notes: notes.join(" "),
  };
}

/** Rule-based estimate in the API response shape (`source: "fallback"`). */
export function fallbackEstimate(text: string): EstimateResponse {
  return toEstimateResponse(parseFallback(text), "fallback");
}
