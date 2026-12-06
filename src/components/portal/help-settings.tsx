"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheckIcon, CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import {
  DISPUTE_WINDOW_HOURS,
  PAYOUT_SPLIT,
  formatCents,
  formatDemoDate,
  useDemo,
  type Incident,
  type IncidentType,
  type Role,
} from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InfoCard } from "./info-card";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";
import { DetailList } from "./booking-bits";

const ISSUE_LABEL: Record<IncidentType, string> = {
  missing_box: "Missing box",
  overdue_checkin: "Overdue check-in",
  cancellation: "Host cancellation",
};

const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Marks a field whose value is mocked for the demo. */
function DemoOnly() {
  return <span className="ml-2 rounded-full bg-surface-sunk px-2 py-0.5 text-[11px] font-extrabold text-muted-foreground">Demo only</span>;
}

/** Help & settings for both roles (issue #36). */
export function HelpSettings({ role }: { role: Role }) {
  const tab = getTab(role, "help");
  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="grid gap-6">
        <Issues role={role} />
        {role === "student" && <Dispute />}
        <div className="grid gap-6 lg:grid-cols-2">
          <Profile role={role} />
          {role === "homeowner" ? <PayoutDetails /> : <HelpLinks />}
        </div>
        {role === "homeowner" && <HelpLinks />}
      </div>
    </>
  );
}

function Issues({ role }: { role: Role }) {
  const { state } = useDemo();
  const mine = new Set(
    state.bookings
      .filter((b) => (role === "student" ? b.studentId === state.student.id : b.hostId === state.homeowner.id))
      .map((b) => b.id),
  );
  const incidents = state.incidents
    .filter((i) => mine.has(i.bookingId))
    .sort((a, b) => Number(b.status === "open") - Number(a.status === "open") || b.openedAt.localeCompare(a.openedAt));

  return (
    <InfoCard
      title={role === "student" ? "Issues on your bookings" : "Incidents"}
      description="Missing boxes, late check-ins and cancellations, and how they were resolved."
    >
      {incidents.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No issues. Use <span className="font-bold text-ink">Simulate issue</span> in the demo bar to see how HomeBase handles one.
        </p>
      ) : (
        <ul className="grid gap-3">
          {incidents.map((incident) => (
            <IncidentRow key={incident.id} incident={incident} role={role} />
          ))}
        </ul>
      )}
    </InfoCard>
  );
}

function IncidentRow({ incident, role }: { incident: Incident; role: Role }) {
  const { actions } = useDemo();
  const [note, setNote] = useState("");
  const open = incident.status === "open";
  return (
    <li className={cn("rounded-lg border p-4", open ? "border-transparent bg-warning-tint" : "border-border bg-background")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-2 font-bold text-ink">
          {open ? (
            <CircleAlertIcon className="size-4 text-warning" aria-hidden="true" />
          ) : (
            <CircleCheckIcon className="size-4 text-success" aria-hidden="true" />
          )}
          {ISSUE_LABEL[incident.type]} · {incident.bookingId}
        </p>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-extrabold", open ? "bg-card text-warning" : "bg-success-tint text-success")}>
          {open ? "Open" : "Resolved"}
        </span>
      </div>
      <p className="mt-1 text-sm text-ink">{incident.description}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Opened {formatDemoDate(incident.openedAt)}
        {incident.resolvedAt && ` · resolved ${formatDemoDate(incident.resolvedAt)}: ${incident.resolution}`}
      </p>
      {open && role === "homeowner" && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            actions.resolveIssue(incident.id, note);
          }}
        >
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-bold text-ink sm:max-w-sm">
            Resolution note (optional)
            <input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder={RESOLVE_HINT[incident.type]} />
          </label>
          <Button type="submit" size="sm">
            Resolve
          </Button>
          {incident.type === "overdue_checkin" && (
            <Link href="/homeowner/inventory" className={buttonVariants({ size: "sm", variant: "outline" })}>
              Do the check-in
            </Link>
          )}
        </form>
      )}
      {open && role === "student" && (
        <p className="mt-3 text-sm text-ink">
          HomeBase is on it.{" "}
          <Link href="/student/messages" className="font-bold text-primary underline-offset-4 hover:underline">
            Message support
          </Link>
        </p>
      )}
    </li>
  );
}

const RESOLVE_HINT: Record<IncidentType, string> = {
  missing_box: "Box found and scanned back in.",
  overdue_checkin: "Midpoint check-in submitted.",
  cancellation: "Refund issued and the booking closed.",
};

const DISPUTE_REASONS = ["An item was damaged", "An item is missing", "I couldn't get access", "Something else"];

function Dispute() {
  const { state, actions } = useDemo();
  const bookings = state.bookings.filter((b) => b.studentId === state.student.id && b.paidAt);
  const [bookingId, setBookingId] = useState("");
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const target = bookingId || bookings.at(-1)?.id || "";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!target) return;
    if (state.role !== "student") actions.setRole("student");
    actions.sendMessage("support-student", `Dispute for ${target}: ${reason.toLowerCase()}.${details.trim() ? ` ${details.trim()}` : ""}`);
    setDetails("");
    setSent(true);
  };

  return (
    <InfoCard
      title="Open a dispute"
      description={`Something wrong after pickup? Tell us within ${DISPUTE_WINDOW_HOURS} hours. The host's final payout stays held while we look into it.`}
    >
      {bookings.length === 0 ? (
        <p className="text-sm text-muted-foreground">You can open a dispute once you have a paid booking.</p>
      ) : sent ? (
        <p role="status" className="text-sm text-ink">
          Sent to HomeBase Support.{" "}
          <Link href="/student/messages" className="font-bold text-primary underline-offset-4 hover:underline">
            See the reply in Messages
          </Link>{" "}
          or{" "}
          <button type="button" className="font-bold text-primary underline-offset-4 hover:underline" onClick={() => setSent(false)}>
            open another
          </button>
          .
        </p>
      ) : (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold text-ink">
            Booking
            <select className={field} value={target} onChange={(e) => setBookingId(e.target.value)}>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-ink">
            What happened
            <select className={field} value={reason} onChange={(e) => setReason(e.target.value)}>
              {DISPUTE_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-ink sm:col-span-2">
            Details
            <textarea
              className={cn(field, "min-h-24 py-2")}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Which item, what you noticed and when"
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit">Send to support</Button>
          </div>
        </form>
      )}
    </InfoCard>
  );
}

function Profile({ role }: { role: Role }) {
  const { selectors } = useDemo();
  const { person, email } = selectors.account(role);
  return (
    <InfoCard title="Profile" description="Your demo account. Editing is turned off in the demo.">
      <div className="flex items-center gap-4">
        <Image src={person.avatar} alt="" width={56} height={56} className="rounded-full" />
        <div>
          <p className="font-heading text-xl font-medium text-ink">{person.firstName}</p>
          <p className="text-sm text-muted-foreground">{role === "student" ? person.school : "Homeowner"}</p>
        </div>
      </div>
      <DetailList
        className="mt-5"
        rows={[
          ["Email", email],
          ["Member since", formatDemoDate(person.memberSince, { withYear: true })],
          [
            "Verification",
            <span key="v" className="inline-flex flex-wrap items-center gap-1 font-bold text-success">
              <BadgeCheckIcon className="size-4" aria-hidden="true" />
              {role === "student" ? "ID and .edu email verified" : "ID and address verified"}
              <DemoOnly />
            </span>,
          ],
        ]}
      />
    </InfoCard>
  );
}

function PayoutDetails() {
  const { selectors } = useDemo();
  const earnings = selectors.homeownerOverview().earnings;
  return (
    <InfoCard title="Payout details" description="Where HomeBase sends your 40/60 payouts.">
      <DetailList
        rows={[
          [
            "Bank account",
            <span key="b">
              Checking ···· 4821
              <DemoOnly />
            </span>,
          ],
          [
            "Identity",
            <span key="i" className="inline-flex items-center gap-1 font-bold text-success">
              <BadgeCheckIcon className="size-4" aria-hidden="true" />
              Verified
              <DemoOnly />
            </span>,
          ],
          [
            "Schedule",
            `${Math.round(PAYOUT_SPLIT.midpoint * 100)}% after the midpoint check-in, ${Math.round(PAYOUT_SPLIT.final * 100)}% after retrieval and the ${DISPUTE_WINDOW_HOURS}-hour dispute window`,
          ],
          ["Paid so far", formatCents(earnings.paid)],
        ]}
      />
    </InfoCard>
  );
}

function HelpLinks() {
  return (
    <InfoCard title="Help" description="Answers to common questions.">
      <ul className="grid gap-2 text-sm">
        <li>
          <Link href="/faq" className="font-bold text-primary underline-offset-4 hover:underline">
            FAQ
          </Link>
        </li>
        <li>
          <Link href="/trust-safety" className="font-bold text-primary underline-offset-4 hover:underline">
            Trust &amp; Safety: verification, contracts and disputes
          </Link>
        </li>
        <li>
          <Link href="/help" className="font-bold text-primary underline-offset-4 hover:underline">
            Help Center
          </Link>
        </li>
      </ul>
    </InfoCard>
  );
}
