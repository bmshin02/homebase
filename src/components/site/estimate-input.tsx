"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircleIcon, SparklesIcon } from "lucide-react";
import { useDemo, type EstimateResponse } from "@/lib/demo";
import { Button } from "@/components/ui/button";

const EXAMPLE = "2 suitcases, a mini fridge, 6 medium boxes of books, a desk chair";

/**
 * "Describe your stuff" on the Find Storage calculator (issue #37). Sends the text to
 * POST /api/estimate (Claude, or the rule-based fallback without a key) and fills the box
 * counts below so the student can adjust them. Errors never block the manual calculator.
 */
export function EstimateInput() {
  const { actions } = useDemo();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const data = (await res.json()) as EstimateResponse | { error: string };
      if (!res.ok || "error" in data) throw new Error("error" in data ? data.error : "Estimate failed");
      actions.setNeeds(data.needs);
      setResult(data);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error && e.message ? `${e.message} You can still set the counts yourself below.` : "Couldn't estimate that. Set the counts yourself below.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-2xl bg-primary-tint p-4">
      <label htmlFor="describe-stuff" className="flex items-center gap-2 font-bold text-primary-pressed">
        <SparklesIcon className="size-4" aria-hidden="true" />
        Describe your stuff and HomeRobo fills in the counts
      </label>
      <textarea
        id="describe-stuff"
        value={text}
        maxLength={1000}
        onChange={(e) => setText(e.target.value)}
        placeholder={EXAMPLE}
        className="min-h-20 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!text.trim() || loading}>
          {loading ? <LoaderCircleIcon data-icon="inline-start" className="animate-spin" /> : <SparklesIcon data-icon="inline-start" />}
          {loading ? "Estimating…" : "Estimate my space"}
        </Button>
        {!text && (
          <button type="button" className="text-sm font-bold text-primary underline-offset-4 hover:underline" onClick={() => setText(EXAMPLE)}>
            Try an example
          </button>
        )}
      </div>
      <div aria-live="polite">
        {result && (
          <p className="text-sm text-ink">
            <span className="font-bold">Found:</span>{" "}
            {result.items.length ? result.items.map((i) => `${i.quantity} × ${i.name}`).join(", ") : "nothing we recognised"}.{" "}
            <span className="text-muted-foreground">
              {result.source === "ai" ? "Estimated by HomeRobo AI." : "Quick estimate."} Adjust the counts below if anything&apos;s off.
            </span>
            {result.notes && <span className="block text-muted-foreground">{result.notes}</span>}
          </p>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </form>
  );
}
