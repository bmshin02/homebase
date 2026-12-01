"use client";

import { useState } from "react";
import { useDemo } from "@/lib/demo";
import { guide } from "./guide-store";

/** Small "Reset the demo" text button with an inline confirm. Closes the guide. */
export function ResetDemoButton() {
  const { actions } = useDemo();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="font-bold text-primary underline-offset-4 hover:underline"
      >
        Reset the demo
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3">
      <span className="font-bold text-ink">Start over with fresh sample data?</span>
      <button
        type="button"
        onClick={() => {
          actions.reset();
          guide.close();
          setConfirming(false);
        }}
        className="font-bold text-primary underline-offset-4 hover:underline"
      >
        Yes, reset
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="font-bold text-muted-foreground underline-offset-4 hover:underline"
      >
        Cancel
      </button>
    </span>
  );
}
