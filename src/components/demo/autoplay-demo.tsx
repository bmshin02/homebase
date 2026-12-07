"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/portal/status-badge";
import { BookingPrice } from "@/components/site/listing-detail";
import { PayoutTimeline } from "@/components/site/payout-timeline";
import { buttonVariants } from "@/components/ui/button";
import { DEMO_LISTING_ID, DemoProvider, useDemo, type DemoActions, type DemoState } from "@/lib/demo";

type DemoStep = {
  title: string;
  role: string;
  description: string;
  run?: (actions: DemoActions, state: DemoState, bookingId: string) => void;
};

const steps: DemoStep[] = [
  { title: "Find storage near campus", role: "Student", description: "Alex compares storage options and their total prices, then chooses Oakwood Garage." },
  { title: "Request the space", role: "Student", description: "Alex sends the request with storage dates and the list of items.",
    run: (actions) => { actions.requestBooking(DEMO_LISTING_ID); } },
  { title: "Accept the request", role: "Homeowner", description: "Maria reviews the request and accepts it.",
    run: (actions, _, id) => actions.acceptRequest(id) },
  { title: "Sign as the homeowner", role: "Homeowner", description: "Maria signs the storage agreement. The student still needs to sign.",
    run: (actions, state, id) => actions.signContract(id, state.homeowner.firstName, "homeowner") },
  { title: "Sign as the student", role: "Student", description: "Alex signs the same agreement. Payment is now available.",
    run: (actions, state, id) => actions.signContract(id, state.student.firstName) },
  { title: "Pay for the booking", role: "Student", description: "Alex makes a simulated payment. HomeBase holds the homeowner’s net payout for the two milestones.",
    run: (actions, _, id) => actions.pay(id) },
  { title: "Drop off the boxes", role: "Student and homeowner", description: "Alex drops off the boxes. Maria checks them into storage.",
    run: (actions) => actions.advanceTo("move_in") },
  { title: "Release the first 40%", role: "Homeowner", description: "Maria completes the midpoint check-in and receives the first part of her payout.",
    run: (actions) => actions.advanceTo("midpoint") },
  { title: "Release the final 60%", role: "Student and homeowner", description: "Alex retrieves the boxes. After the dispute window closes, Maria receives the rest of her payout.",
    run: (actions) => actions.advanceTo("final_payout") },
];

function Playback() {
  const { state, actions, selectors } = useDemo();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const step = steps[index];
  const finished = index === steps.length - 1;
  const booking = selectors.activeBooking();
  const bookingId = booking?.id ?? "";
  const listing = selectors.listingById(DEMO_LISTING_ID);
  const price = booking?.price ?? selectors.matches().find(({ listing }) => listing.id === DEMO_LISTING_ID)?.price;
  const midpoint = booking?.payouts.find(({ milestone }) => milestone === "midpoint");
  const final = booking?.payouts.find(({ milestone }) => milestone === "final");

  useEffect(() => {
    if (!playing || finished) return;
    const timer = window.setTimeout(() => {
      steps[index + 1].run?.(actions, state, bookingId);
      setIndex(index + 1);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [actions, bookingId, finished, index, playing, state]);

  return (
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="grid gap-4 rounded-3xl border border-border bg-card p-5 sm:p-7" aria-label="Automatic walkthrough">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-primary">{step.role} · Step {index + 1} of {steps.length}</p>
          {booking && <StatusBadge status={booking.status} />}
        </div>
        <progress className="h-2 w-full accent-primary" value={index + 1} max={steps.length} aria-label="Walkthrough progress" />
        <div aria-live="polite">
          <h2 className="text-2xl font-semibold">{step.title}</h2>
          <p className="mt-2">{step.description}</p>
          {finished && <p className="mt-2 font-bold text-primary">Walkthrough complete.</p>}
        </div>
        {booking?.acceptedAt && (
          <dl className="grid gap-2 rounded-xl bg-primary-tint p-3 text-sm sm:grid-cols-2">
            <div><dt className="font-bold">Homeowner signature</dt><dd>{booking.hostSignedBy ?? "Awaiting signature"}</dd></div>
            <div><dt className="font-bold">Student signature</dt><dd>{booking.signedBy ?? "Awaiting signature"}</dd></div>
          </dl>
        )}
        {midpoint && final && midpoint.status !== "cancelled" && final.status !== "cancelled" && booking && (
          <PayoutTimeline total={booking.price.hostPayout / 100}
            midpoint={{ amount: midpoint.amount / 100, status: midpoint.status, date: midpoint.releasedAt }}
            final={{ amount: final.amount / 100, status: final.status, date: final.releasedAt }}
          />
        )}
        <div className="flex flex-wrap gap-2">
          {!finished && <button type="button" className={buttonVariants()} onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Resume"}</button>}
          <button type="button" className={buttonVariants({ variant: "outline" })} onClick={() => {
            actions.reset();
            setIndex(0);
            setPlaying(true);
          }}>Replay</button>
          <Link href="/demo" className={buttonVariants({ variant: "ghost" })}>Try it yourself</Link>
        </div>
      </section>
      {listing && (
        <aside className="overflow-hidden rounded-3xl border border-border bg-card">
          {listing.photos[0] && <div className="relative aspect-video bg-primary-tint"><Image src={listing.photos[0]} alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" /></div>}
          <div className="grid gap-3 p-5">
            <h2 className="text-xl font-semibold">{listing.title}</h2>
            <p className="text-sm">{listing.distanceMiles} mi from {state.campus.name}</p>
            {price && <BookingPrice price={price} />}
            <p className="text-sm text-muted-foreground">Sample booking. No real charge.</p>
          </div>
        </aside>
      )}
    </div>
  );
}

export function AutoplayDemo() {
  return <DemoProvider persist={false}><Playback /></DemoProvider>;
}
