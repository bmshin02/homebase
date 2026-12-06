"use client";

import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { formatDemoDate, useDemo, type Booking } from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InfoCard } from "./info-card";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";
import { formatSlot } from "./moving";

type Kind = "dropoff" | "checkin" | "pickup";

interface Handover {
  kind: Kind;
  at: string; // ISO datetime
  booking: Booking;
  done: boolean;
}

const KIND: Record<Kind, { label: string; dot: string }> = {
  dropoff: { label: "Drop-off", dot: "bg-primary" },
  checkin: { label: "Midpoint check-in", dot: "bg-sun" },
  pickup: { label: "Pickup", dot: "bg-success" },
};

const RANGE = ["bg-primary-tint", "bg-sun-tint", "bg-success-tint"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Every handover for a booking: drop-off, midpoint check-in and pickup (done or planned). */
function handovers(b: Booking): Handover[] {
  return [
    { kind: "dropoff", at: b.movedInAt ?? b.moveInAt ?? `${b.startDate}T17:00:00.000Z`, booking: b, done: Boolean(b.movedInAt) },
    { kind: "checkin", at: b.checkedInAt ?? b.checkInDueAt, booking: b, done: Boolean(b.checkedInAt) },
    { kind: "pickup", at: b.retrievedAt ?? b.retrievalAt ?? `${b.endDate}T17:00:00.000Z`, booking: b, done: Boolean(b.retrievedAt) },
  ];
}

const ymd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Homeowner → Calendar (issue #33): month view of availability, bookings and handovers. */
export function HostCalendar() {
  const { state, selectors } = useDemo();
  const tab = getTab("homeowner", "calendar");
  const now = new Date(state.now);
  const [month, setMonth] = useState({ y: now.getUTCFullYear(), m: now.getUTCMonth() });

  const listings = state.listings.filter((l) => l.hostId === state.homeowner.id);
  const bookings = state.bookings.filter(
    (b) => b.hostId === state.homeowner.id && !["declined", "cancelled", "requested"].includes(b.status),
  );
  const events = bookings.flatMap(handovers).sort((a, b) => a.at.localeCompare(b.at));
  const today = state.now.slice(0, 10);

  const first = new Date(Date.UTC(month.y, month.m, 1));
  const daysInMonth = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: first.getUTCDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => ymd(month.y, month.m, i + 1)),
  ];
  const available = (day: string) => listings.some((l) => l.isActive && l.availableFrom <= day && day <= l.availableTo);
  const shift = (delta: number) => setMonth(({ y, m }) => ({ y: y + Math.floor((m + delta) / 12), m: (((m + delta) % 12) + 12) % 12 }));
  const upcoming = events.filter((e) => !e.done && e.at.slice(0, 10) >= today).slice(0, 6);

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <InfoCard
          title={first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
          action={
            <div className="flex gap-1">
              <Button size="icon-sm" variant="outline" onClick={() => shift(-1)} aria-label="Previous month">
                <ChevronLeftIcon />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMonth({ y: now.getUTCFullYear(), m: now.getUTCMonth() })}>
                Today
              </Button>
              <Button size="icon-sm" variant="outline" onClick={() => shift(1)} aria-label="Next month">
                <ChevronRightIcon />
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border">
            {WEEKDAYS.map((d) => (
              <div key={d} aria-hidden="true" className="bg-card py-2 text-center text-xs font-bold text-muted-foreground">
                {d}
              </div>
            ))}
            {cells.map((day, i) => {
              if (!day) return <div key={`blank-${i}`} aria-hidden="true" className="bg-surface-sunk/50" />;
              const stays = bookings.filter((b) => b.startDate <= day && day <= b.endDate);
              const dayEvents = events.filter((e) => e.at.slice(0, 10) === day);
              return (
                <div
                  key={day}
                  role="group"
                  aria-label={`${formatDemoDate(day, { withYear: true })}${available(day) ? "" : ", not available"}${dayEvents.length ? `: ${dayEvents.map((e) => `${KIND[e.kind].label} ${e.booking.id}`).join(", ")}` : ""}`}
                  className={cn("flex min-h-20 flex-col gap-1 p-1.5 sm:min-h-24", available(day) ? "bg-card" : "bg-surface-sunk")}
                >
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs font-bold",
                      day === today ? "bg-primary text-primary-foreground" : "text-ink",
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {stays.map((b) => (
                    <span
                      key={b.id}
                      className={cn("truncate rounded px-1 text-[10px] font-bold text-ink", RANGE[bookings.indexOf(b) % RANGE.length])}
                      title={`${b.id} in storage`}
                    >
                      {b.id}
                    </span>
                  ))}
                  {dayEvents.map((e) => (
                    <span key={`${e.booking.id}-${e.kind}`} className="flex items-center gap-1 text-[10px] leading-tight text-ink">
                      <span className={cn("size-1.5 shrink-0 rounded-full", KIND[e.kind].dot)} aria-hidden="true" />
                      <span className="truncate">{KIND[e.kind].label}</span>
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {(Object.keys(KIND) as Kind[]).map((k) => (
              <li key={k} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", KIND[k].dot)} aria-hidden="true" />
                {KIND[k].label}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border border-border bg-surface-sunk" aria-hidden="true" />
              Not available
            </li>
          </ul>
        </InfoCard>

        <InfoCard title="Coming up">
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No handovers scheduled.</p>
          ) : (
            <ol className="grid gap-3">
              {upcoming.map((e) => (
                <li key={`${e.booking.id}-${e.kind}`} className="flex gap-2.5">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND[e.kind].dot)} aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-ink">
                      {KIND[e.kind].label} · {e.booking.id}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {e.kind === "checkin" ? `Due by ${formatDemoDate(e.at, { withYear: true })}` : formatSlot(e.at)} ·{" "}
                      {selectors.listingById(e.booking.listingId)?.title}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </InfoCard>
      </div>
    </>
  );
}
