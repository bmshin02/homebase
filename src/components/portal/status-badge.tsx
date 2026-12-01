import type { BookingStatus } from "@/lib/demo";
import { cn } from "@/lib/utils";

type Tone = "info" | "pending" | "success" | "error";

/* Labels follow the booking lifecycle in src/lib/demo/types.ts. */
const STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  requested: { label: "Requested", tone: "pending" },
  accepted: { label: "Accepted", tone: "info" },
  declined: { label: "Declined", tone: "error" },
  signed: { label: "Contract signed", tone: "info" },
  paid: { label: "Paid", tone: "info" },
  moved_in: { label: "In storage", tone: "success" },
  midpoint_checked: { label: "Check-in done", tone: "success" },
  retrieved: { label: "Picked up", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "error" },
};

const TONE: Record<Tone, string> = {
  info: "bg-primary-tint text-primary-pressed",
  pending: "bg-warning-tint text-warning",
  success: "bg-success-tint text-success",
  error: "bg-error-tint text-destructive",
};

/** Pill showing where a booking is in its lifecycle (DESIGN.md §4, status badges). */
export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const { label, tone } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold tracking-[0.2px]",
        TONE[tone],
        className,
      )}
    >
      {label}
    </span>
  );
}
