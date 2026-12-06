"use client";

import Link from "next/link";
import { PageHeader } from "@/components/portal/page-header";
import { StatusBadge } from "@/components/portal/status-badge";
import { AgreementSignature, BookingAgreement } from "@/components/site/listing-detail";
import { buttonVariants } from "@/components/ui/button";
import { formatCents, useDemo, type Role } from "@/lib/demo";

export function BookingList({ role }: { role: Role }) {
  const { state, actions, selectors } = useDemo();
  const isStudent = role === "student";
  const bookings = state.bookings.filter((booking) =>
    isStudent ? booking.studentId === state.student.id : booking.hostId === state.homeowner.id,
  ).reverse();

  return (
    <>
      <PageHeader title={isStudent ? "My Bookings" : "Booking Requests and Bookings"} />
      {bookings.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card p-6">
          <p>{isStudent ? "Your bookings will appear after you request a space." : "Student requests for your spaces will appear here."}</p>
          {isStudent && <Link href="/student/find-storage" className={buttonVariants({ className: "mt-4" })}>Find storage</Link>}
        </div>
      ) : (
        <ul className="grid gap-4">
          {bookings.map((booking) => (
            <li key={booking.id} className="grid gap-3 rounded-3xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">{selectors.listingById(booking.listingId)?.title ?? "Storage space"}</h2>
                <StatusBadge status={booking.status} />
              </div>
              <p className="text-sm">{booking.id} · {booking.startDate} to {booking.endDate} · {formatCents(isStudent ? booking.price.total : booking.price.hostPayout)}</p>
              {booking.acceptedAt && (
                <details>
                  <summary className="mb-2 w-fit cursor-pointer font-bold text-primary">Storage agreement</summary>
                  <BookingAgreement booking={booking} />
                </details>
              )}
              {!isStudent && (booking.status === "accepted" || booking.status === "signed") && !booking.hostSignedBy && (
                <section className="grid gap-2">
                  <h3 className="font-bold">Sign as homeowner</h3>
                  <AgreementSignature label="Homeowner name" onSign={(name) => actions.signContract(booking.id, name, "homeowner")} />
                </section>
              )}
              {isStudent && ["requested", "accepted", "signed"].includes(booking.status) && (
                <Link className={buttonVariants({ variant: "outline", className: "w-fit" })} href={`/listings/${encodeURIComponent(booking.listingId)}`}>
                  Continue booking
                </Link>
              )}
              {!isStudent && booking.status === "requested" && (
                <div className="flex flex-wrap gap-2">
                  <button className={buttonVariants()} type="button" onClick={() => actions.acceptRequest(booking.id)}>Accept request</button>
                  <button className={buttonVariants({ variant: "outline" })} type="button" onClick={() => actions.declineRequest(booking.id)}>Decline request</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
