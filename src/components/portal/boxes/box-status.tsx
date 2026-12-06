import type { BoxStatus, ScanStage } from "@/lib/demo";
import { cn } from "@/lib/utils";

export const STAGE_LABEL: Record<ScanStage, string> = {
  move_in: "Scanned in",
  midpoint: "Checked at midpoint",
  return: "Returned",
};

const STATUS: Record<BoxStatus, { label: string; className: string }> = {
  packed: { label: "Packed", className: "bg-surface-sunk text-ink" },
  stored: { label: "Stored", className: "bg-primary-tint text-primary-pressed" },
  returned: { label: "Returned", className: "bg-success-tint text-success" },
  missing: { label: "Missing", className: "bg-error-tint text-destructive" },
};

export function BoxStatusChip({ status, className }: { status: BoxStatus; className?: string }) {
  const s = STATUS[status];
  return <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", s.className, className)}>{s.label}</span>;
}
