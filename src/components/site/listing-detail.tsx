"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { PageHeader, StatusBadge } from "@/components/portal";
import { SponsoredOfferCard } from "@/components/portal/booking-bits";
import { buttonVariants } from "@/components/ui/button";
import { formatCents, useDemo, type Booking, type DemoActions, type MovingMethod, type PriceBreakdown } from "@/lib/demo";

export function BookingPrice({ price }: { price: PriceBreakdown }) {
  return (
    <dl className="grid gap-2 text-sm">
      <div className="flex justify-between gap-3"><dt>Storage</dt><dd>{formatCents(price.storage)}</dd></div>
      <div className="flex justify-between gap-3"><dt>Moving</dt><dd>{formatCents(price.moving)}</dd></div>
      <div className="flex justify-between gap-3"><dt>{price.homeownerFee === undefined ? "HomeBase service fee" : "Student Protection & Service Fee"}</dt><dd>{formatCents(price.commission)}</dd></div>
      <div className="flex justify-between gap-3 border-t border-border pt-2 font-bold"><dt>Total</dt><dd>{formatCents(price.total)}</dd></div>
    </dl>
  );
}

export function BookingAgreement({ booking }: { booking: Booking }) {
  return (
    <div className="grid gap-2 text-sm">
      <p>Storage dates {booking.startDate} to {booking.endDate}.</p>
      <p>Student and host agree to schedule access and handoffs, and to store only the items listed in the booking. The demo uses a draft agreement.</p>
      <p>Student signature · {booking.signedBy || "Awaiting signature"}</p>
      <p>Homeowner signature · {booking.hostSignedBy || (booking.paidAt ? "Unavailable for this older booking" : "Awaiting signature")}</p>
    </div>
  );
}

export function AgreementSignature({ label, onSign }: { label: string; onSign(name: string): void }) {
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  return (
    <form className="grid gap-3" onSubmit={(event) => {
      event.preventDefault();
      if (agreed && name.trim()) onSign(name.trim());
    }}>
      <label className="grid gap-1 text-sm font-bold">
        {label}
        <input className="min-h-11 rounded-xl border border-input px-3" value={name} onChange={(event) => setName(event.target.value)} required />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} required />
        I agree to the demo storage agreement.
      </label>
      <button className={buttonVariants()} type="submit" disabled={!agreed || !name.trim()}>Sign agreement</button>
    </form>
  );
}

function Checkout({ booking, actions, portalHost }: { booking: Booking; actions: DemoActions; portalHost: boolean }) {
  const { selectors } = useDemo();
  const awaitingSignatures = booking.status === "accepted" || (booking.status === "signed" && !booking.hostSignedBy);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Booking {booking.id}</h2>
        <StatusBadge status={booking.status} />
      </div>
      <BookingPrice price={booking.price} />
      {booking.status === "requested" && (
        <>
          <p className="text-sm">Waiting for the host to respond.</p>
          <button type="button" className={buttonVariants()} onClick={() => actions.acceptRequest(booking.id)}>
            Simulate host acceptance
          </button>
        </>
      )}
      {awaitingSignatures && (
        <>
          <h3 className="font-bold">Storage agreement</h3>
          <BookingAgreement booking={booking} />
          {!booking.signedBy && <AgreementSignature label="Student name" onSign={(name) => actions.signContract(booking.id, name)} />}
          {!booking.hostSignedBy && (
            <>
              <p className="text-sm">Payment opens after both parties sign.</p>
              {portalHost ? (
                <Link href="/homeowner/bookings" className={buttonVariants({ variant: "outline" })}>Open homeowner bookings</Link>
              ) : (
                <details className="grid gap-2">
                  <summary className="mb-2 cursor-pointer font-bold text-primary">Simulate the homeowner signature</summary>
                  <AgreementSignature label="Demo homeowner name" onSign={(name) => actions.signContract(booking.id, name, "homeowner")} />
                </details>
              )}
            </>
          )}
        </>
      )}
      {booking.status === "signed" && booking.signedBy && booking.hostSignedBy && (
        <>
          <BookingAgreement booking={booking} />
          <p className="rounded-xl bg-sun-tint p-3 font-bold">Demo payment. No real charge.</p>
          <button type="button" className={buttonVariants()} onClick={() => actions.pay(booking.id)}>Simulate payment</button>
        </>
      )}
      {booking.paidAt && (
        <>
          <p role="status" className="font-bold text-primary">Demo payment confirmed.</p>
          <BookingAgreement booking={booking} />
          {selectors.offers("booking_confirmation").map((offer) => (
            <SponsoredOfferCard key={offer.id} offer={offer} />
          ))}
          <Link href="/student/bookings" className={buttonVariants({ variant: "outline" })}>Open student bookings</Link>
        </>
      )}
    </>
  );
}

export function ListingDetail({ id }: { id: string }) {
  const { state, selectors, actions } = useDemo();
  const [requestError, setRequestError] = useState(false);
  const listing = selectors.listingById(id);
  const booking = state.bookings.findLast((entry) =>
    entry.listingId === id && entry.studentId === state.student.id &&
    entry.status !== "declined" && entry.status !== "cancelled" &&
    (entry.status !== "completed" || entry.id === state.activeBookingId),
  );
  const match = selectors.matches().find((entry) => entry.listing.id === id);

  if (!listing) {
    return <><PageHeader title="Listing unavailable" /><Link className={buttonVariants()} href="/find-storage">Find storage</Link></>;
  }

  const host = state.people.find((person) => person.id === listing.hostId) ??
    (state.homeowner.id === listing.hostId ? state.homeowner : undefined);

  return (
    <>
      <Link href="/find-storage" className="mb-4 inline-block font-bold text-primary underline underline-offset-4">Back to search</Link>
      <PageHeader title={listing.title} description={`${listing.neighborhood} · ${listing.distanceMiles} mi from ${state.campus.name}`} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {listing.photos.map((photo, index) => (
              <div key={`${photo}-${index}`} className="relative aspect-3/2 overflow-hidden rounded-2xl bg-primary-tint">
                <Image src={photo} fill sizes="(min-width: 640px) 40vw, 100vw" alt={`${listing.title}, view ${index + 1}`} className="object-cover" />
              </div>
            ))}
          </div>
          <section className="grid gap-2">
            <h2 className="text-2xl font-semibold">About this space</h2>
            <p>{listing.description}</p>
            <p>Fits approximately {listing.capacityBoxes} medium boxes.</p>
            <ul className="flex flex-wrap gap-2">
              {listing.features.map((feature) => <li key={feature} className="rounded-full bg-primary-tint px-3 py-1 text-sm capitalize">{feature.replaceAll("_", " ")}</li>)}
            </ul>
          </section>
          {host && (
            <section className="rounded-2xl border border-border bg-card p-4">
              <h2 className="text-xl font-semibold">Hosted by {host.firstName}</h2>
              <p>{host.verified ? "Verified in the demo" : "Demo host"}</p>
            </section>
          )}
          <section className="grid gap-3">
            <h2 className="text-2xl font-semibold">Reviews{listing.rating > 0 && ` · ${listing.rating.toFixed(1)}/5`}</h2>
            {listing.reviews.length === 0 && <p>No reviews yet.</p>}
            {listing.reviews.map((review) => (
              <blockquote key={review.id} className="rounded-2xl bg-card p-4">
                <p className="font-bold">{review.authorName} · {review.rating}/5</p>
                <p className="mt-1">{review.comment}</p>
              </blockquote>
            ))}
          </section>
        </div>
        <aside className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-float lg:sticky lg:top-6">
          {booking ? <Checkout key={booking.id} booking={booking} actions={actions} portalHost={booking.hostId === state.homeowner.id} /> : (
            <>
              <h2 className="text-xl font-semibold">Request this space</h2>
              <p className="text-sm">{state.needs.startDate || "Choose a start date"} to {state.needs.endDate || "choose an end date"}</p>
              <label className="grid gap-1 text-sm font-bold">
                Moving method
                <select className="min-h-11 rounded-xl border border-input bg-card px-3" value={state.needs.movingMethod} onChange={(event) => actions.setNeeds({ movingMethod: event.target.value as MovingMethod })}>
                  {!listing.movingMethods.includes(state.needs.movingMethod) && <option disabled value={state.needs.movingMethod}>Choose an available method</option>}
                  {state.movingOptions.filter((option) => listing.movingMethods.includes(option.method)).map((option) => (
                    <option key={option.method} value={option.method}>{option.label}</option>
                  ))}
                </select>
              </label>
              {match && match.price.months > 0 ? (
                <>
                  <BookingPrice price={match.price} />
                  <button type="button" className={buttonVariants()} onClick={() => setRequestError(!actions.requestBooking(id))}>Request booking</button>
                  {requestError && <p role="alert">This request could not be created. Try again from search.</p>}
                </>
              ) : <p className="text-sm">Adjust your search requirements to book this space.</p>}
            </>
          )}
        </aside>
      </div>
    </>
  );
}
