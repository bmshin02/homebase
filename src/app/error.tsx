"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Error boundary for every route. The demo runs on sample data in this browser,
 * so the most likely fix after a crash is to try again or reset the demo.
 */
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <Link href="/" aria-label="HomeBase home">
        <Logo />
      </Link>
      <div className="grid max-w-md gap-2">
        <h1 className="font-heading text-4xl font-medium text-primary">Something went wrong</h1>
        <p className="text-muted-foreground">
          This page hit a snag. Try again, or reset the demo to start over with fresh sample data.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Button
          variant="outline"
          onClick={() => {
            localStorage.removeItem("homebase-demo");
            // Full reload so the demo store re-seeds from scratch.
            window.location.replace(window.location.origin);
          }}
        >
          Reset the demo
        </Button>
        <Link href="/" className={buttonVariants({ variant: "ghost" })}>
          Go home
        </Link>
      </div>
    </main>
  );
}
