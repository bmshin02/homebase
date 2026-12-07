"use client";

import Link from "next/link";
import { CalendarCheckIcon, CoinsIcon, HourglassIcon, PackageIcon, WarehouseIcon } from "lucide-react";
import { Countdown, EmptyState, InfoCard, PageHeader, StatCard, StatusBadge, getTab } from "@/components/portal";
import { BookingPrice } from "@/components/site/listing-detail";
import { PayoutTimeline } from "@/components/site/payout-timeline";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatCents, formatDemoDate, useDemo, type ActionItem, type Role } from "@/lib/demo";
import {
  BoxStatusCounts,
  CardLink,
  DetailList,
  ElapsedBar,
  SponsoredOfferCard,
  contractStatus,
  dateRange,
  itemsSummary,
  movingLabel,
} from "./booking-bits";

export function BookingOverview({ role }: { role: Role }) {
  return role === "student" ? <StudentOverview /> : <HomeownerOverview />;
}

function StudentOverview() {
  const { state, selectors } = useDemo();
  const tab = getTab("student", "");
  const overview = selectors.studentOverview();
  const booking = overview.activeBooking;
  const listing = overview.activeListing;
  const offers = selectors.offers("student_overview");
  const host = booking ? state.people.concat(state.homeowner).find((p) => p.id === booking.hostId) : undefined;

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active bookings" value={overview.activeBookings} icon={CalendarCheckIcon} />
        <StatCard label="Stored boxes" value={overview.storedBoxes} icon={PackageIcon} />
        <StatCard label="Storage time elapsed" value={booking ? `${overview.percentElapsed}%` : "–"} icon={HourglassIcon} />
      </div>

      {overview.nextActions.length > 0 && (
        <InfoCard title="Up next" tone="highlight" className="mb-6">
          <ActionList items={overview.nextActions} now={state.now} />
        </InfoCard>
      )}

      {booking ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <InfoCard
            title={listing?.title ?? "Active booking"}
            description={`${booking.id}${listing ? ` · ${listing.neighborhood}` : ""}${host ? ` · Host ${host.firstName}` : ""}`}
            action={<StatusBadge status={booking.status} />}
          >
            <div className="grid gap-5">
              <ElapsedBar pct={overview.percentElapsed} />
              <DetailList
                rows={[
                  ["Dates", dateRange(booking)],
                  ["Storing", itemsSummary(booking)],
                  ["Moving", movingLabel(state, booking)],
                  ["Contract", contractStatus(booking)],
                  ["Paid", booking.paidAt ? `${formatCents(booking.price.total)} · held by HomeBase until the stay is done` : "Not yet"],
                ]}
              />
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <CardLink href="/student/bookings">Booking and contract</CardLink>
                <CardLink href="/student/payments">Receipt</CardLink>
                <CardLink href="/student/moving">Moving</CardLink>
              </div>
            </div>
          </InfoCard>
          <div className="grid content-start gap-6">
            <InfoCard title="My boxes" action={<CardLink href="/student/boxes">Open</CardLink>}>
              {booking.boxes.length > 0 ? (
                <BoxStatusCounts boxes={booking.boxes} />
              ) : (
                <p className="text-sm text-muted-foreground">Box labels are created when you pay.</p>
              )}
            </InfoCard>
            {offers.map((offer) => (
              <SponsoredOfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        </div>
      ) : (
        <>
          {overview.nextActions.length === 0 && (
            <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
          )}
          {offers.length > 0 && (
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {offers.map((offer) => (
                <SponsoredOfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function HomeownerOverview() {
  const { state, selectors, actions } = useDemo();
  const tab = getTab("homeowner", "");
  const overview = selectors.homeownerOverview();
  const hostBookings = state.bookings.filter((b) => b.hostId === state.homeowner.id);
  const checkIns = hostBookings.filter((b) => b.status === "moved_in");
  const stored = hostBookings.filter((b) => b.boxes.some((box) => box.status === "stored"));
  const studentName = (id: string) => state.people.concat(state.student).find((p) => p.id === id)?.firstName ?? "A student";
  const nextPayout = hostBookings
    .flatMap((b) => b.payouts.filter((p) => p.status === "held").map((p) => ({ booking: b, payout: p })))
    .sort((a, b) => a.booking.midpointAt.localeCompare(b.booking.midpointAt))[0];
  // Requests and check-ins have their own cards above.
  const tasks = overview.tasks.filter((t) => !t.title.startsWith("Respond to request") && !t.title.startsWith("Required check-in"));

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Earnings"
          value={formatCents(overview.earnings.total)}
          hint={`${formatCents(overview.earnings.paid)} paid · ${formatCents(overview.earnings.pending)} pending`}
          icon={CoinsIcon}
        />
        <StatCard label="Active bookings" value={overview.activeBookings} icon={CalendarCheckIcon} />
        <StatCard label="Space occupied" value={`${overview.occupancyPct}%`} icon={WarehouseIcon} />
      </div>

      <div className="grid gap-6">
        {overview.pendingRequests.map((request) => {
          const listing = selectors.listingById(request.listingId);
          return (
            <InfoCard
              key={request.id}
              tone="highlight"
              title={`New request from ${studentName(request.studentId)}`}
              description={`${request.id} · ${listing?.title ?? "Your space"}`}
              action={<Countdown to={request.respondBy} now={state.now} label="Respond in" />}
            >
              <DetailList
                rows={[
                  ["Storing", itemsSummary(request)],
                  ["Dates", `${dateRange(request)} · ${request.estimate.days} days`],
                  ["Space needed", `${request.estimate.boxEquivalents} medium-box equivalents (${request.estimate.requiredCuFt} cu ft)`],
                  ["You earn", formatCents(request.price.hostPayout)],
                ]}
              />
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={() => actions.acceptRequest(request.id)}>Accept request</Button>
                <Button variant="outline" onClick={() => actions.declineRequest(request.id)}>
                  Decline
                </Button>
                <Link href="/homeowner/bookings" className={buttonVariants({ variant: "ghost" })}>
                  View details
                </Link>
              </div>
            </InfoCard>
          );
        })}

        {checkIns.map((booking) => (
          <InfoCard
            key={booking.id}
            title={`Midpoint check-in · ${booking.id}`}
            description="Scan each box and add a photo to release 40% of your payout."
            action={<Countdown to={booking.checkInDueAt} now={state.now} label="Due in" />}
          >
            <Link href="/homeowner/inventory" className={buttonVariants()}>
              Start check-in
            </Link>
          </InfoCard>
        ))}

        {tasks.length > 0 && (
          <InfoCard title="Upcoming actions">
            <ActionList items={tasks} now={state.now} />
          </InfoCard>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <InfoCard title="Inventory" action={<CardLink href="/homeowner/inventory">Open</CardLink>}>
            {stored.length > 0 ? (
              <ul className="grid gap-3">
                {stored.map((b) => (
                  <li key={b.id} className="grid gap-2">
                    <p className="text-sm font-bold text-ink">
                      {b.id} · {studentName(b.studentId)} · {selectors.listingById(b.listingId)?.title}
                    </p>
                    <BoxStatusCounts boxes={b.boxes} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No boxes stored right now.</p>
            )}
          </InfoCard>
          <InfoCard title="Earnings" action={<CardLink href="/homeowner/earnings">Open</CardLink>}>
            <DetailList
              rows={[
                ["Paid out", formatCents(overview.earnings.paid)],
                ["Held by HomeBase", formatCents(overview.earnings.pending)],
                [
                  "Next payout",
                  nextPayout
                    ? `${formatCents(nextPayout.payout.amount)} (${nextPayout.payout.pct}%) · ${nextPayout.booking.id} after ${nextPayout.payout.milestone === "midpoint" ? "the midpoint check-in" : "retrieval"}`
                    : "None scheduled",
                ],
              ]}
            />
          </InfoCard>
        </div>

        {hostBookings.length === 0 && overview.pendingRequests.length === 0 && (
          <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
        )}
      </div>
    </>
  );
}

function ActionList({ items, now }: { items: ActionItem[]; now: string }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
          <div>
            {item.href ? (
              <Link href={item.href} className="font-bold text-primary underline-offset-4 hover:underline">
                {item.title}
              </Link>
            ) : (
              <p className="font-bold text-ink">{item.title}</p>
            )}
            {item.detail && <p className="text-sm text-muted-foreground">{item.detail}</p>}
          </div>
          {item.dueAt && <Countdown to={item.dueAt} now={now} />}
        </li>
      ))}
    </ul>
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
              {!isStudent && booking.price.homeownerFee !== undefined && (
                <dl className="grid gap-1 text-sm">
                  <div className="flex justify-between gap-3"><dt>Storage earnings</dt><dd>{formatCents(booking.price.storage)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Homeowner fee</dt><dd>−{formatCents(booking.price.homeownerFee)}</dd></div>
                  {booking.needs.movingMethod === "host_pickup" && (
                    <div className="flex justify-between gap-3"><dt>Host pickup earnings</dt><dd>{formatCents(booking.price.moving)}</dd></div>
                  )}
                </dl>
              )}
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
      {!isStudent && bookings.length > 0 && (
        <InfoCard title="Payout history" className="mt-5">
          {bookings.some((b) => b.payouts.some((p) => p.status === "released")) ? (
            <ul className="divide-y divide-border">
              {bookings
                .flatMap((b) => b.payouts.filter((p) => p.status === "released").map((p) => ({ b, p })))
                .sort((x, y) => (y.p.releasedAt ?? "").localeCompare(x.p.releasedAt ?? ""))
                .map(({ b, p }) => (
                  <li key={`${b.id}-${p.milestone}`} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm first:pt-0 last:pb-0">
                    <span>
                      <span className="font-bold text-ink">{formatCents(p.amount)}</span> · {b.id} · {p.pct}%{" "}
                      {p.milestone === "midpoint" ? "after midpoint check-in" : "after retrieval"}
                    </span>
                    <span className="text-muted-foreground">{p.releasedAt ? formatDemoDate(p.releasedAt, { withYear: true }) : ""}</span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing paid out yet. 40% is released after the midpoint check-in.</p>
          )}
        </InfoCard>
      )}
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
