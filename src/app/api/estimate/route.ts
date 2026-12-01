/**
 * POST /api/estimate (#29): free-text belongings list → `EstimateResponse`.
 *
 * Body: `EstimateRequest` `{ text }` (1–1000 characters). With ANTHROPIC_API_KEY
 * set, Claude returns a structured estimate (`source: "ai"`); without a key, or
 * on any error or timeout, the rule-based parser answers (`source: "fallback"`).
 * Bad input gets a 400 `{ error }`.
 */
import { fallbackEstimate } from "@/lib/estimate/fallback";
import { toEstimateResponse, validateEstimateRequest } from "@/lib/estimate/schema";
import { estimateWithClaude } from "@/lib/estimate/server";
import type { EstimateResponse } from "@/lib/demo/types";

export const maxDuration = 30;

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const check = validateEstimateRequest(body);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(fallbackEstimate(check.text) satisfies EstimateResponse);
  }

  try {
    const estimate = await estimateWithClaude(check.text);
    return Response.json(toEstimateResponse(estimate, "ai") satisfies EstimateResponse);
  } catch (error) {
    // Log the failure kind only: never the key, never the student's text.
    const name = error instanceof Error ? error.name : "UnknownError";
    const status = typeof error === "object" && error !== null && "status" in error ? error.status : undefined;
    console.warn(`[estimate] Claude call failed (${name}${status ? ` ${status}` : ""}); using fallback`);
    return Response.json(fallbackEstimate(check.text) satisfies EstimateResponse);
  }
}
