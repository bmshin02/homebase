import { cn } from "@/lib/utils";

type Milestone = {
  amount: number;
  status: "held" | "released";
  date?: string;
};

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function PayoutTimeline({
  total,
  midpoint,
  final,
}: {
  total: number;
  midpoint: Milestone;
  final: Milestone;
}) {
  const milestones = [
    { label: "Midpoint check-in", percent: 40, ...midpoint },
    { label: "Retrieval and dispute window", percent: 60, ...final },
  ];

  return (
    <figure className="rounded-3xl bg-card p-5 sm:p-6">
      <figcaption className="mb-4 font-bold text-ink">Host payout · {dollars.format(total)}</figcaption>
      <div className="mb-4 flex h-2 gap-1 overflow-hidden rounded-full bg-primary-tint" aria-hidden="true">
        {milestones.map(({ label, percent, status }) => (
          <span key={label} className={status === "released" ? "bg-primary" : ""} style={{ flex: percent }} />
        ))}
      </div>
      <ol className="grid list-decimal gap-4 pl-5 marker:font-bold marker:text-primary lg:grid-cols-3 lg:gap-8">
        <li>
          <p className="font-bold">Paid and held</p>
          <p className="text-sm text-muted-foreground">The student pays at booking.</p>
        </li>
        {milestones.map(({ label, amount, percent, status, date }) => (
          <li key={label}>
            <p className="font-bold">{label} · {percent}%</p>
            <p className="text-sm text-muted-foreground">
              {dollars.format(amount)}{date && <> · <time dateTime={date}>{dates.format(new Date(date))}</time></>}
            </p>
            <p className={cn("mt-1 text-sm font-bold", status === "released" ? "text-primary" : "text-muted-foreground")}>
              {status === "released" ? "Released" : "Held"}
            </p>
          </li>
        ))}
      </ol>
    </figure>
  );
}
