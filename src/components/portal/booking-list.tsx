"use client";

import Link from "next/link";
import { PageHeader } from "@/components/portal/page-header";
import { BookingNextAction } from "@/components/portal/booking-next-action";
import { StatusBadge } from "@/components/portal/status-badge";
import { AgreementSignature, BookingAgreement } from "@/components/site/listing-detail";
import { buttonVariants } from "@/components/ui/button";
import { formatCents, formatDemoDate, useDemo, type Role, type TimelineEventType } from "@/lib/demo";
import { dateRange, itemsSummary } from "./booking-bits";

const EVENT_LABEL: Partial<Record<TimelineEventType, string>> = {
  request: "Requested",
  accept: "Accepted",
  decline: "Declined",
  sign: "Signed",
  pay: "Paid",
  move_in: "Moved in",
  check_in: "Midpoint check-in",
  schedule_retrieval: "Retrieval scheduled",
  retrieve: "Retrieved",
  close_dispute_window: "Dispute window closed",
  cancel: "Cancelled",
  payout_released: "Payout released",
  box_scanned: "Box scanned",
  evidence_added: "Photo added",
  incident_opened: "Issue reported",
  incident_resolved: "Issue resolved",
};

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
            <li id={`booking-${booking.id}`} key={booking.id} className="grid scroll-mt-6 gap-3 rounded-3xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold">{selectors.listingById(booking.listingId)?.title ?? "Storage space"}</h2>
                <StatusBadge status={booking.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                {booking.id} · {dateRange(booking)} · {itemsSummary(booking)} ·{" "}
                <span className="font-bold text-ink">{isStudent ? `${formatCents(booking.price.total)} total` : `${formatCents(booking.price.hostPayout)} to you`}</span>
              </p>
              <BookingNextAction booking={booking} role={role} hasHomeownerPortal={booking.hostId === state.homeowner.id} />
              {booking.acceptedAt && (isStudent || booking.hostSignedBy || !["accepted", "signed"].includes(booking.status)) && (
                <details>
                  <summary className="mb-2 w-fit cursor-pointer font-bold text-primary">Storage agreement</summary>
                  <BookingAgreement booking={booking} />
                </details>
              )}
              <details>
                <summary className="w-fit cursor-pointer font-bold text-primary">History</summary>
                <ol className="mt-2 grid gap-1.5 border-l-2 border-primary-tint pl-4 text-sm">
                  {booking.timeline.map((event) => (
                    <li key={event.id}>
                      <span className="font-semibold text-ink">{EVENT_LABEL[event.type] ?? event.type}</span>
                      {event.note ? ` · ${event.note}` : ""}{" "}
                      <span className="text-muted-foreground">· {formatDemoDate(event.at)}</span>
                    </li>
                  ))}
                </ol>
              </details>
              {!isStudent && (booking.status === "accepted" || booking.status === "signed") && !booking.hostSignedBy && (
                <section className="grid gap-2">
                  <h3 className="font-bold">Sign as homeowner</h3>
                  <BookingAgreement booking={booking} />
                  <AgreementSignature label="Homeowner name" onSign={(name) => actions.signContract(booking.id, name, "homeowner")} />
                </section>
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
