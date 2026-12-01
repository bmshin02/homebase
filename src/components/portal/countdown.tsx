import { ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/** "2 days 4 hours", "3 hours", "12 minutes": the two largest units, rounded down. */
export function formatDuration(ms: number): string {
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  if (days > 0) return hours > 0 ? `${plural(days, "day")} ${plural(hours, "hour")}` : plural(days, "day");
  if (hours > 0) return plural(hours, "hour");
  return plural(Math.max(minutes, 1), "minute");
}

/**
 * Time left until a deadline ("Respond in 1 day 4 hours").
 *
 * Static text in P1: it does not tick. `now` comes from the demo clock so the
 * server and browser render the same thing and "advance time" moves it.
 * Turns warning-colored inside 24 hours and error-colored once overdue.
 */
export function Countdown({
  to,
  now,
  label = "Due in",
  className,
}: {
  to: string | Date;
  now: string | Date;
  /** Words before the time left, e.g. "Respond in" or "Check-in due in". */
  label?: string;
  className?: string;
}) {
  const target = new Date(to);
  const left = target.getTime() - new Date(now).getTime();
  const overdue = left <= 0;
  const urgent = !overdue && left < DAY;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-bold",
        overdue ? "text-destructive" : urgent ? "text-warning" : "text-ink",
        className,
      )}
    >
      <ClockIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
      <time dateTime={target.toISOString()}>
        {overdue ? `Overdue by ${formatDuration(-left)}` : `${label} ${formatDuration(left)}`}
      </time>
    </span>
  );
}
