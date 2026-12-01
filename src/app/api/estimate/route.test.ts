import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EstimateResponse } from "@/lib/demo/types";

const { estimateWithClaude } = vi.hoisted(() => ({ estimateWithClaude: vi.fn() }));
vi.mock("@/lib/estimate/server", () => ({ estimateWithClaude }));

import { POST } from "./route";

function post(body: unknown, raw = false): Request {
  return new Request("http://localhost/api/estimate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}

const EXAMPLE = "2 suitcases, mini fridge, 6 boxes, bike, desk chair";

describe("POST /api/estimate", () => {
  beforeEach(() => {
    estimateWithClaude.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("uses the fallback when no API key is set", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const res = await POST(post({ text: EXAMPLE }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as EstimateResponse;
    expect(json.source).toBe("fallback");
    expect(json.needs.boxes.medium).toBe(6);
    expect(estimateWithClaude).not.toHaveBeenCalled();
  });

  it("returns the AI estimate when Claude answers", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    estimateWithClaude.mockResolvedValue({
      boxes: { small: 0, medium: 8, large: 0 },
      largeItems: [{ kind: "bike", quantity: 1 }],
      customItems: [{ label: "Guitar case", quantity: 1, lengthIn: 42, widthIn: 16, heightIn: 6 }],
      notes: "Assumed 2 extra boxes for clothes.",
    });
    const res = await POST(post({ text: EXAMPLE }));
    const json = (await res.json()) as EstimateResponse;
    expect(json.source).toBe("ai");
    expect(json.needs.boxes.medium).toBe(8);
    expect(json.needs.largeItems).toEqual({ bike: 1 });
    expect(json.needs.customBoxes).toHaveLength(1);
    expect(json.notes).toBe("Assumed 2 extra boxes for clothes.");
    expect(estimateWithClaude).toHaveBeenCalledWith(EXAMPLE);
  });

  it("falls back when the Claude call fails", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    estimateWithClaude.mockRejectedValue(new Error("timeout"));
    const res = await POST(post({ text: EXAMPLE }));
    expect(res.status).toBe(200);
    const json = (await res.json()) as EstimateResponse;
    expect(json.source).toBe("fallback");
    expect(json.needs.largeItems.suitcase).toBe(2);
  });

  it("never logs the API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-secret-test-key");
    estimateWithClaude.mockRejectedValue(new Error("boom"));
    await POST(post({ text: EXAMPLE }));
    const logged = vi.mocked(console.warn).mock.calls.flat().join(" ");
    expect(logged).not.toContain("sk-secret-test-key");
  });

  it("returns 400 for bad input", async () => {
    for (const req of [post({}), post({ text: "" }), post({ text: "x".repeat(1001) }), post("{oops", true)]) {
      const res = await POST(req);
      expect(res.status).toBe(400);
      expect(await res.json()).toHaveProperty("error");
    }
    expect(estimateWithClaude).not.toHaveBeenCalled();
  });
});
