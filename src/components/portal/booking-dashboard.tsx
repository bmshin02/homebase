"use client";

import Link from "next/link";
import { Countdown, EmptyState, PageHeader, StatCard, StatusBadge, getTab } from "@/components/portal";
import { BookingAgreement, BookingPrice } from "@/components/site/listing-detail";
import { PayoutTimeline } from "@/components/site/payout-timeline";
import { buttonVariants } from "@/components/ui/button";
import { formatCents, useDemo, type Role } from "@/lib/demo";

export function BookingOverview({ role }: { role: Role }) {
  const { state, selectors, actions } = useDemo();
  const tab = getTab(role, "");
  const student = selectors.studentOverview();
  const host = selectors.homeownerOverview();
  const isStudent = role === "student";
  const active = student.activeBooking;
  const tasks = isStudent ? student.nextActions : host.tasks;
  const requests = isStudent ? [] : host.pendingRequests;

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {isStudent ? (
          <>
            <StatCard label="Active bookings" value={student.activeBookings} />
            <StatCard label="Stored boxes" value={student.storedBoxes} />
            <StatCard label="Storage time elapsed" value={active ? `${student.percentElapsed}%` : "–"} />
          </>
        ) : (
          <>
            <StatCard label="Earnings" value={formatCents(host.earnings.total)} hint={`${formatCents(host.earnings.paid)} paid · ${formatCents(host.earnings.pending)} pending`} />
            <StatCard label="Bookings" value={host.activeBookings} />
            <StatCard label="Space occupied" value={`${host.occupancyPct}%`} />
          </>
        )}
      </div>
      {isStudent && active && (
        <section className="mb-5 grid gap-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">{student.activeListing?.title ?? "Active booking"}</h2>
          <p>{active.id} · <StatusBadge status={active.status} /></p>
          <BookingAgreement booking={active} />
          <Link className="w-fit font-bold text-primary underline" href="/student/boxes">My Boxes</Link>
        </section>
      )}
      {requests.map((request) => (
        <section key={request.id} className="mb-5 grid gap-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">New request · {request.id}</h2>
          <p>{request.estimate.boxEquivalents} medium-box equivalents · {request.estimate.days} days</p>
          <Countdown to={request.respondBy} now={state.now} label="Respond in" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonVariants()} onClick={() => actions.acceptRequest(request.id)}>Accept request</button>
            <button type="button" className={buttonVariants({ variant: "outline" })} onClick={() => actions.declineRequest(request.id)}>Decline request</button>
          </div>
        </section>
      ))}
      {tasks.length > 0 && (
        <section className="mb-5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Upcoming actions</h2>
          <ul className="mt-3 divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.id} className="grid gap-1 py-2">
                <Link className="w-fit font-bold text-primary underline" href={task.href === "/homeowner/requests" ? "/homeowner/bookings" : task.href === "/homeowner/check-ins" ? "/homeowner/inventory" : (task.href ?? `/${role}/bookings`)}>
                  {task.title}
                </Link>
                {task.detail && <p className="text-sm">{task.detail}</p>}
                {task.dueAt && <Countdown to={task.dueAt} now={state.now} />}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!isStudent && (host.activeBookings > 0 || host.earnings.total > 0) && (
        <div className="flex flex-wrap gap-3">
          <Link href="/homeowner/inventory" className={buttonVariants({ variant: "outline" })}>Open inventory</Link>
          <Link href="/homeowner/earnings" className={buttonVariants({ variant: "outline" })}>View earnings</Link>
        </div>
      )}
      {tasks.length === 0 && !active && (isStudent || host.earnings.total === 0) && (
        <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
      )}
    </>
  );
}

export function BookingMoney({ role }: { role: Role }) {
  const { state, selectors } = useDemo();
  const isStudent = role === "student";
  const tab = getTab(role, isStudent ? "payments" : "earnings");
  const bookings = state.bookings.filter((booking) =>
    (booking.payouts.length > 0 || (isStudent && booking.refund)) &&
    (isStudent ? booking.studentId === state.student.id : booking.hostId === state.homeowner.id),
  ).reverse();

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      {bookings.length === 0 && <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />}
      <div className="grid gap-4">
        {bookings.map((booking) => {
          const midpoint = booking.payouts.find((payout) => payout.milestone === "midpoint");
          const final = booking.payouts.find((payout) => payout.milestone === "final");
          const held = booking.payouts.reduce((total, payout) => payout.status === "held" ? total + payout.amount : total, 0);
          return (
            <section key={booking.id} className="grid gap-3 rounded-2xl border border-border bg-card p-5">
              <h2 className="text-xl font-semibold">{booking.id} · {selectors.listingById(booking.listingId)?.title ?? "Storage space"}</h2>
              {isStudent && <BookingPrice price={booking.price} />}
              <p className="text-sm font-bold">{formatCents(held)} currently held</p>
              {midpoint && final && midpoint.status !== "cancelled" && final.status !== "cancelled" && (
                <PayoutTimeline total={booking.price.hostPayout / 100}
                  midpoint={{ amount: midpoint.amount / 100, status: midpoint.status, date: midpoint.releasedAt ?? booking.midpointAt }}
                  final={{ amount: final.amount / 100, status: final.status, date: final.releasedAt ?? booking.disputeWindowEndsAt }}
                />
              )}
              {!isStudent && booking.status === "cancelled" && (
                <p className="text-sm">Released before or at cancellation {formatCents(booking.payouts.reduce(
                  (total, payout) => payout.status === "released" ? total + payout.amount : total, 0,
                ))}</p>
              )}
            </section>
          );
        })}
      </div>
      {isStudent && bookings.length > 0 && (
        <section className="mt-5 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Refunds</h2>
          {bookings.some((booking) => booking.refund) ? (
            <ul className="mt-2 grid gap-3">
              {bookings.map(({ id, refund }) => refund && (
                <li key={id}>
                  <p className="font-bold">{id} · {formatCents(refund.amount)} refunded</p>
                  <p className="text-sm">{refund.reason}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1">No demo refunds yet.</p>}
        </section>
      )}
    </>
  );
}
