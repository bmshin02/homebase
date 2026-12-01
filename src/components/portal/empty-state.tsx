import type { ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Doodle, one heading line, one body line and at most one button (DESIGN.md §4). */
export function EmptyState({
  illustration,
  title,
  body,
  action,
  className,
}: {
  /** A doodle from `@/components/brand/doodles`. */
  illustration?: ReactNode;
  title: string;
  body: string;
  action?: { label: string; href: string };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-lg border border-dashed border-hairline-strong bg-card px-6 py-12 text-center",
        className,
      )}
    >
      {illustration}
      <h2 className={cn("font-heading text-xl font-medium", illustration && "mt-4")}>{title}</h2>
      <p className="mt-2 max-w-sm text-muted-foreground">{body}</p>
      {action && (
        <Link href={action.href} className={cn(buttonVariants(), "mt-6")}>
          {action.label}
        </Link>
      )}
    </div>
  );
}
