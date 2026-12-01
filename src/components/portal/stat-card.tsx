import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A single headline number on a portal overview ("6 stored boxes"). */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: string;
  value: string | number;
  /** Small muted line under the value, e.g. "$136 paid · $204 pending". */
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-border bg-card p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-muted-foreground">{label}</p>
        {Icon && <Icon className="size-5 text-primary" strokeWidth={1.75} aria-hidden="true" />}
      </div>
      <p className="mt-2 font-heading text-[28px] leading-tight font-semibold text-primary">{value}</p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
