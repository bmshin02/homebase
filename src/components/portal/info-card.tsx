import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** White card with a heading row (and optional action) for portal sections. */
export function InfoCard({
  title,
  description,
  action,
  tone = "default",
  className,
  children,
}: {
  title: string;
  description?: string;
  /** Rendered at the right of the heading row, e.g. a "View all" link. */
  action?: ReactNode;
  /** "highlight" is the sun-tint card for the one thing that needs attention. */
  tone?: "default" | "highlight";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-lg border p-5 sm:p-6",
        tone === "highlight" ? "border-transparent bg-sun-tint" : "border-border bg-card",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h2 className="font-heading text-xl font-medium">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
