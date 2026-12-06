"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarClockIcon, CheckIcon, TruckIcon } from "lucide-react";
import { formatCents, useDemo, type Booking, type MovingMethod } from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InfoCard } from "./info-card";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";
import { DetailList } from "./booking-bits";

/** Handover time slots (demo times are shown in UTC so they read the same everywhere). */
const SLOTS = [
  { hour: 10, label: "10:00 AM" },
  { hour: 13, label: "1:00 PM" },
  { hour: 16, label: "4:00 PM" },
  { hour: 18, label: "6:00 PM" },
];

const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** "Jun 15, 2027 · 10:00 AM" */
export function formatSlot(at: string): string {
  const d = new Date(at);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  return `${date} · ${time}`;
}

/** Student → Moving (issue #33): moving method and cost, drop-off and pickup appointments. */
export function StudentMoving() {
  const { state, selectors } = useDemo();
  const tab = getTab("student", "moving");
  const booking = selectors.activeBooking() ?? selectors.studentOverview().activeBooking;

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      {booking && !["declined", "cancelled"].includes(booking.status) ? (
        <div className="grid gap-6">
          <Plan booking={booking} />
          <div className="grid gap-6 lg:grid-cols-2">
            <DropOff booking={booking} />
            <Pickup booking={booking} />
          </div>
        </div>
      ) : (
        <NoBooking selected={state.needs.movingMethod} />
      )}
    </>
  );
}

function Plan({ booking }: { booking: Booking }) {
  const { state, selectors } = useDemo();
  const option = state.movingOptions.find((o) => o.method === booking.needs.movingMethod);
  return (
    <InfoCard
      title="Your moving plan"
      description={`${booking.id} · ${selectors.listingById(booking.listingId)?.title ?? "Storage space"}`}
      action={<TruckIcon className="size-6 text-primary" strokeWidth={1.75} aria-hidden="true" />}
    >
      <DetailList
        rows={[
          ["Method", option?.label ?? "Drop off yourself"],
          ["How it works", option?.description ?? ""],
          ["Cost", booking.price.moving > 0 ? `${formatCents(booking.price.moving)} round trip (in your booking total)` : "Free"],
        ]}
      />
    </InfoCard>
  );
}

function DropOff({ booking }: { booking: Booking }) {
  const { actions } = useDemo();
  const editable = ["accepted", "signed", "paid"].includes(booking.status);
  const maxDate = booking.midpointAt.slice(0, 10);
  return (
    <InfoCard title="Drop-off" description={`Bring your things on or after ${booking.startDate}.`}>
      {booking.movedInAt ? (
        <Done text={`Moved in ${formatSlot(booking.movedInAt)}`} />
      ) : booking.status === "requested" ? (
        <p className="text-sm text-muted-foreground">Pick a drop-off time once the host accepts your request.</p>
      ) : (
        <>
          {booking.moveInAt && <Scheduled text={formatSlot(booking.moveInAt)} />}
          {editable && (
            <SlotPicker
              key={booking.moveInAt ?? "new"}
              min={booking.startDate}
              max={maxDate}
              initial={booking.moveInAt}
              cta={booking.moveInAt ? "Change drop-off" : "Book drop-off"}
              onPick={(at) => actions.scheduleMoveIn(booking.id, at)}
            />
          )}
        </>
      )}
    </InfoCard>
  );
}

function Pickup({ booking }: { booking: Booking }) {
  const { state, actions } = useDemo();
  const canSchedule = ["moved_in", "midpoint_checked"].includes(booking.status);
  const today = state.now.slice(0, 10);
  const min = today > booking.midpointAt.slice(0, 10) ? today : booking.midpointAt.slice(0, 10);
  return (
    <InfoCard title="Pickup" description={`Get everything back by ${booking.endDate}.`}>
      {booking.retrievedAt ? (
        <Done text={`Picked up ${formatSlot(booking.retrievedAt)}`} />
      ) : (
        <>
          {booking.retrievalAt && <Scheduled text={formatSlot(booking.retrievalAt)} />}
          {canSchedule ? (
            <SlotPicker
              key={booking.retrievalAt ?? "new"}
              min={min}
              max={booking.endDate}
              start={booking.endDate}
              initial={booking.retrievalAt}
              cta={booking.retrievalAt ? "Change pickup" : "Book pickup"}
              onPick={(at) => actions.scheduleRetrieval(booking.id, at)}
            />
          ) : (
            <p className="text-sm text-muted-foreground">You can book a pickup time once your boxes are in storage.</p>
          )}
        </>
      )}
    </InfoCard>
  );
}

function SlotPicker({
  min,
  max,
  start,
  initial,
  cta,
  onPick,
}: {
  min: string;
  max: string;
  /** Date shown first when nothing is booked yet (default: min). */
  start?: string;
  initial?: string;
  cta: string;
  onPick(at: string): void;
}) {
  const [date, setDate] = useState(initial?.slice(0, 10) ?? start ?? min);
  const [hour, setHour] = useState(initial ? new Date(initial).getUTCHours() : SLOTS[0].hour);
  const valid = date >= min && date <= max;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) onPick(`${date}T${String(hour).padStart(2, "0")}:00:00.000Z`);
  };
  return (
    <form onSubmit={submit} className="grid gap-3">
      <label className="grid gap-1 text-sm font-bold text-ink">
        Date
        <input type="date" className={field} min={min} max={max} value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm font-bold text-ink">Time</legend>
        <div className="flex flex-wrap gap-2">
          {SLOTS.map((slot) => (
            <label
              key={slot.hour}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1.5 text-sm font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                hour === slot.hour ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-ink hover:bg-primary-tint",
              )}
            >
              <input type="radio" name="slot" className="sr-only" checked={hour === slot.hour} onChange={() => setHour(slot.hour)} />
              {slot.label}
            </label>
          ))}
        </div>
      </fieldset>
      {!valid && <p className="text-sm text-destructive">Pick a date between {min} and {max}.</p>}
      <Button type="submit" className="w-fit" disabled={!valid}>
        <CalendarClockIcon data-icon="inline-start" />
        {cta}
      </Button>
    </form>
  );
}

function Scheduled({ text }: { text: string }) {
  return (
    <p className="mb-4 rounded-lg bg-primary-tint px-3 py-2 text-sm font-bold text-primary-pressed">
      <CalendarClockIcon className="mr-1.5 inline size-4 align-[-3px]" aria-hidden="true" />
      Booked for {text}
    </p>
  );
}

function Done({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-1.5 text-sm font-bold text-success">
      <CheckIcon className="size-4" strokeWidth={3} aria-hidden="true" />
      {text}
    </p>
  );
}

function NoBooking({ selected }: { selected: MovingMethod }) {
  const { state, actions } = useDemo();
  return (
    <InfoCard title="How you'll move" description="Pick a method now; it's used when you book a space. Prices are one way.">
      <ul className="grid gap-3 md:grid-cols-3">
        {state.movingOptions.map((o) => (
          <li key={o.method}>
            <button
              type="button"
              aria-pressed={selected === o.method}
              onClick={() => actions.setNeeds({ movingMethod: o.method })}
              className={cn(
                "flex h-full w-full flex-col gap-1 rounded-lg border p-4 text-left transition-colors",
                selected === o.method ? "border-primary bg-primary-tint" : "border-border bg-background hover:bg-primary-tint/50",
              )}
            >
              <span className="font-bold text-ink">{o.label}</span>
              <span className="text-sm text-muted-foreground">{o.description}</span>
              <span className="mt-auto pt-2 font-heading text-lg text-primary">{o.priceOneWay ? formatCents(o.priceOneWay) : "Free"}</span>
            </button>
          </li>
        ))}
      </ul>
      <Link href="/student/find-storage" className={buttonVariants({ className: "mt-5" })}>
        Find a space
      </Link>
    </InfoCard>
  );
}
