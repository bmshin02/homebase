/**
 * Claude call for the HomeRobo AI estimator (#29). Server only: the API key
 * comes from ANTHROPIC_API_KEY and never reaches the browser.
 *
 * `estimateWithClaude` throws on any problem (network, timeout, refusal,
 * truncated or invalid JSON); the route catches that and uses the fallback.
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { BOX_SPECS, LARGE_ITEM_CU_FT } from "@/lib/demo/config";
import { ESTIMATE_OUTPUT_SCHEMA, parseModelEstimate, type ParsedEstimate } from "./schema";

export const ESTIMATE_MODEL = "claude-sonnet-5-5";
export const ESTIMATE_TIMEOUT_MS = 15_000;

const box = (size: keyof typeof BOX_SPECS) => {
  const { lengthIn, widthIn, heightIn } = BOX_SPECS[size];
  return `${lengthIn}x${widthIn}x${heightIn} in`;
};

const SYSTEM_PROMPT = `You estimate storage space for college students who store their belongings over the summer.
The student lists their things in free text. Turn the list into counts:
- boxes: standard moving boxes. small = ${box("small")} (books, kitchen items), medium = ${box("medium")} (clothes, general items), large = ${box("large")} (bedding, bulky soft items). Boxes the student mentions without a size are medium. Loose items that belong in boxes (clothes, books, shoes) become a sensible number of boxes.
- largeItems: items stored as they are. Allowed kinds: ${Object.keys(LARGE_ITEM_CU_FT).join(", ")}.
- customItems: anything else that won't go in a box (guitar, monitor, shelf), with a short label and approximate outer dimensions in inches.
Use the quantities the student gives; assume 1 when none is given. Don't invent items they didn't mention.
notes: one or two short sentences for the student (assumptions you made), or an empty string.`;

export class EstimateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EstimateError";
  }
}

/** Asks Claude for a structured estimate. Throws on any failure. */
export async function estimateWithClaude(text: string, client?: Anthropic): Promise<ParsedEstimate> {
  const anthropic =
    client ??
    new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      timeout: ESTIMATE_TIMEOUT_MS,
      maxRetries: 0, // the fallback is the retry; keep the student's wait under the timeout
    });

  const response = await anthropic.beta.messages.create(
    {
      model: ESTIMATE_MODEL,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: text }],
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: ESTIMATE_OUTPUT_SCHEMA },
      },
      // On a policy decline, let the API retry on a fallback model inside the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    },
    { signal: AbortSignal.timeout(ESTIMATE_TIMEOUT_MS) },
  );

  if (response.stop_reason !== "end_turn") {
    throw new EstimateError(`Unexpected stop reason: ${response.stop_reason}`);
  }
  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new EstimateError("No text in the response");

  let json: unknown;
  try {
    json = JSON.parse(textBlock.text);
  } catch {
    throw new EstimateError("Response was not valid JSON");
  }
  const estimate = parseModelEstimate(json);
  if (!estimate) throw new EstimateError("Response did not match the estimate schema");
  return estimate;
}
