import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { ESTIMATE_MODEL, estimateWithClaude } = await import("./server");

const validJson = JSON.stringify({
  boxes: { small: 0, medium: 6, large: 0 },
  largeItems: [{ kind: "suitcase", quantity: 2 }],
  customItems: [],
  notes: "",
});

/** A stand-in client whose beta.messages.create returns `response` (no network). */
function fakeClient(response: unknown) {
  const create = vi.fn().mockResolvedValue(response);
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

const message = (text: string, stop_reason = "end_turn") => ({
  stop_reason,
  content: [{ type: "text", text }],
});

describe("estimateWithClaude", () => {
  it("sends the fixed schema to the configured model and returns the parsed estimate", async () => {
    const { client, create } = fakeClient(message(validJson));
    const estimate = await estimateWithClaude("2 suitcases, 6 boxes", client);
    expect(estimate.boxes.medium).toBe(6);
    expect(estimate.largeItems).toEqual([{ kind: "suitcase", quantity: 2 }]);

    const params = create.mock.calls[0][0];
    expect(params.model).toBe(ESTIMATE_MODEL);
    expect(params.output_config.format.type).toBe("json_schema");
    expect(params.messages).toEqual([{ role: "user", content: "2 suitcases, 6 boxes" }]);
  });

  it("throws on a refusal or truncated answer", async () => {
    await expect(estimateWithClaude("x", fakeClient(message(validJson, "refusal")).client)).rejects.toThrow();
    await expect(estimateWithClaude("x", fakeClient(message("{", "max_tokens")).client)).rejects.toThrow();
  });

  it("throws on invalid JSON or schema mismatch", async () => {
    await expect(estimateWithClaude("x", fakeClient(message("not json")).client)).rejects.toThrow(/JSON/);
    await expect(estimateWithClaude("x", fakeClient(message('{"boxes":{}}')).client)).rejects.toThrow(/schema/);
  });

  it("throws when there is no text block", async () => {
    const { client } = fakeClient({ stop_reason: "end_turn", content: [] });
    await expect(estimateWithClaude("x", client)).rejects.toThrow(/No text/);
  });
});
