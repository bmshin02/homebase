"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { boxKindLabel, formatDemoDate, type Booking, type Box, type BoxStatus, type DemoState, type SponsoredOffer } from "@/lib/demo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** "Feb 1 – Jun 10, 2027" */
export function dateRange(booking: Pick<Booking, "startDate" | "endDate">): string {
  return `${formatDemoDate(booking.startDate)} – ${formatDemoDate(booking.endDate, { withYear: true })}`;
}

/** Who has signed the storage agreement so far. */
export function contractStatus(booking: Booking): string {
  if (booking.signedBy && booking.hostSignedBy) return `Signed by ${booking.signedBy} and ${booking.hostSignedBy}`;
  if (booking.signedBy) return `Signed by ${booking.signedBy}, waiting for the homeowner`;
  if (booking.hostSignedBy) return `Signed by ${booking.hostSignedBy}, waiting for the student`;
  if (booking.paidAt) return `Signed by ${booking.signedBy ?? "the student"}`;
  return booking.acceptedAt ? "Ready to sign" : "Sent after the host accepts";
}

export function movingLabel(state: DemoState, booking: Booking): string {
  return state.movingOptions.find((o) => o.method === booking.needs.movingMethod)?.label ?? "Drop off yourself";
}

/** What the student is storing: "6 medium boxes, 1 suitcase". */
export function itemsSummary(booking: Booking): string {
  const counts = new Map<string, number>();
  for (const box of booking.boxes) counts.set(boxKindLabel(box), (counts.get(boxKindLabel(box)) ?? 0) + 1);
  if (counts.size === 0) {
    const { boxes, largeItems } = booking.needs;
    const parts = [
      ...Object.entries(boxes).filter(([, n]) => n > 0).map(([size, n]) => `${n} ${size}`),
      ...Object.entries(largeItems).filter(([, n]) => (n ?? 0) > 0).map(([kind, n]) => `${n} ${kind.replace("_", " ")}`),
    ];
    return parts.length ? parts.join(", ") : `${booking.estimate.boxEquivalents} box equivalents`;
  }
  return [...counts].map(([label, n]) => `${n} × ${label.toLowerCase()}`).join(", ");
}

/** Label/value rows inside a card. */
export function DetailList({ rows, className }: { rows: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]", className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-semibold text-muted-foreground">{label}</dt>
          <dd className="text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Storage time elapsed, as a bar. */
export function ElapsedBar({ pct }: { pct: number }) {
  const value = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-muted-foreground">
        <span>Storage time</span>
        <span>{value}% elapsed</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary-tint" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Storage time elapsed">
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const BOX_STATUS: { status: BoxStatus; label: string }[] = [
  { status: "packed", label: "Packed" },
  { status: "stored", label: "Stored" },
  { status: "returned", label: "Returned" },
  { status: "missing", label: "Missing" },
];

/** Count of boxes per status, skipping zero rows except "stored". */
export function BoxStatusCounts({ boxes }: { boxes: Box[] }) {
  const rows = BOX_STATUS.map(({ status, label }) => ({ label, status, n: boxes.filter((b) => b.status === status).length })).filter(
    (r) => r.n > 0 || r.status === "stored",
  );
  return (
    <ul className="flex flex-wrap gap-2">
      {rows.map((r) => (
        <li
          key={r.status}
          className={cn(
            "rounded-full px-3 py-1 text-sm font-bold",
            r.status === "missing" ? "bg-error-tint text-destructive" : r.status === "returned" ? "bg-success-tint text-success" : "bg-primary-tint text-primary-pressed",
          )}
        >
          {r.n} {r.label.toLowerCase()}
        </li>
      ))}
    </ul>
  );
}

/** A partner offer, always labelled Sponsored. Demo offers don't go anywhere. */
export function SponsoredOfferCard({ offer }: { offer: SponsoredOffer }) {
  const [clicked, setClicked] = useState(false);
  return (
    <section className="rounded-lg border border-border bg-card p-5" aria-label={`Sponsored: ${offer.sponsor}`}>
      <p className="w-fit rounded-full bg-sun-tint px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-ink uppercase">Sponsored</p>
      <h3 className="mt-3 font-heading text-lg font-medium text-ink">{offer.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{offer.body}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className={buttonVariants({ variant: "outline", size: "sm" })} onClick={() => setClicked(true)}>
          {offer.ctaLabel}
        </button>
        <span className="text-xs text-muted-foreground">{clicked ? "Demo partner, nothing to buy here." : offer.sponsor}</span>
      </div>
    </section>
  );
}

/** A text link styled for cards. */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-sm font-bold text-primary underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
