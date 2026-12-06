"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDownIcon,
  CircleAlertIcon,
  FastForwardIcon,
  InfoIcon,
  ListChecksIcon,
  PlayIcon,
  RepeatIcon,
  RotateCcwIcon,
} from "lucide-react";
import {
  DEMO_LISTING_ID,
  canSimulateIssue,
  formatDemoDate,
  useDemo,
  type IncidentType,
  type Role,
} from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { guide, useGuide } from "@/components/demo/guide-store";
import { ROLE_LABEL, otherRole, portalHome } from "@/components/demo/progress";
import { cn } from "@/lib/utils";
import { Countdown } from "./countdown";
import { StatusBadge } from "./status-badge";

const ISSUES: { type: IncidentType; label: string; hint: string }[] = [
  { type: "missing_box", label: "A box goes missing", hint: "Host can't find a box at a scan" },
  { type: "overdue_checkin", label: "Check-in is overdue", hint: "Host missed the midpoint deadline" },
  { type: "cancellation", label: "Host cancels", hint: "Refund policy kicks in" },
];

/**
 * Demo control bar (issue #30), shown at the top of every portal page while the portals
 * run on demo data. One shared booking drives both portals, so switching role keeps it.
 * Advance time and Simulate issue act on the active demo booking; the milestone track
 * shows where it is. Also keeps the demo engine's role in sync with the portal viewed.
 */
export function DemoBanner({ role }: { role: Role }) {
  const router = useRouter();
  const open = useGuide();
  const { state, actions, selectors } = useDemo();
  const [confirmingReset, setConfirmingReset] = useState(false);
  // null: open on desktop, closed on small screens (CSS); then whatever the visitor picks.
  const [expanded, setExpanded] = useState<boolean | null>(null);

  useEffect(() => {
    if (state.role !== role) actions.setRole(role);
  }, [state.role, role, actions]);

  // An open guide follows the portal being viewed.
  useEffect(() => {
    if (open && open.role !== role) guide.follow(role);
  }, [open, role]);

  const other = otherRole(role);
  const booking = selectors.activeBooking();
  const milestones = selectors.milestones();
  const deadline = selectors.upcomingDeadlines(role).find((d) => !booking || d.bookingId === booking.id);

  const switchRole = () => {
    actions.signIn(other);
    if (open) guide.open(other);
    router.push(portalHome(other));
  };

  const reset = () => {
    actions.reset();
    actions.setRole(role);
    guide.open(role);
    setConfirmingReset(false);
    router.push(selectors.steps(role)[0]?.href ?? portalHome(role));
  };

  const simulate = (type: IncidentType) => {
    actions.simulateIssue(type);
    router.push(`${portalHome(role)}/help`);
  };

  return (
    <section aria-label="Demo controls" className="mb-6 rounded-md bg-primary-tint text-sm text-primary-pressed">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <p className="flex min-w-48 flex-1 items-start gap-2.5">
          <InfoIcon className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            <span className="font-extrabold">Demo mode, sample data.</span>{" "}
            <span className="hidden sm:inline">Nothing here is a real booking or payment.</span>
          </span>
        </p>
        {booking && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink">{booking.id}</span>
            <StatusBadge status={booking.status} />
            {deadline && (
              <Countdown
                to={deadline.dueAt}
                now={state.now}
                label={deadline.label}
                className="rounded-full bg-card px-2.5 py-0.5"
              />
            )}
          </div>
        )}
        <button
          type="button"
          className={cn(buttonVariants({ size: "xs", variant: "ghost" }), "ml-auto")}
          aria-expanded={expanded ?? undefined}
          aria-controls="demo-controls-body"
          onClick={() => setExpanded((v) => !(v ?? window.matchMedia("(min-width: 1024px)").matches))}
        >
          Demo controls
          <ChevronDownIcon
            data-icon="inline-end"
            className={cn("transition-transform", expanded === true && "rotate-180", expanded === null && "lg:rotate-180")}
          />
        </button>
      </div>

      <div
        id="demo-controls-body"
        className={cn(
          "border-t border-primary/15 px-4 py-3",
          expanded === null ? "hidden lg:block" : expanded ? "block" : "hidden",
        )}
      >
        {confirmingReset ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 font-extrabold">Start over with fresh sample data?</span>
            <Button size="xs" variant="outline" onClick={reset}>
              Yes, reset
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setConfirmingReset(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {booking ? (
              <DropdownMenu>
                <DropdownMenuTrigger className={buttonVariants({ size: "xs", variant: "outline" })}>
                  <FastForwardIcon data-icon="inline-start" />
                  Advance time
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64">
                  {milestones.map((m) => (
                    <DropdownMenuItem
                      key={m.milestone}
                      disabled={m.reached}
                      className="min-h-9"
                      onClick={() => actions.advanceTo(m.milestone)}
                    >
                      <span className="flex-1">{m.label}</span>
                      {m.reached && <span className="text-xs text-muted-foreground">done</span>}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button size="xs" variant="outline" onClick={() => actions.requestBooking(DEMO_LISTING_ID)}>
                <PlayIcon data-icon="inline-start" />
                Start a sample booking
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger className={buttonVariants({ size: "xs", variant: "outline" })} disabled={!booking}>
                <CircleAlertIcon data-icon="inline-start" />
                Simulate issue
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64">
                {ISSUES.map((issue) => (
                  <DropdownMenuItem
                    key={issue.type}
                    disabled={!booking || !canSimulateIssue(booking, issue.type, state.incidents)}
                    className="min-h-11 flex-col items-start gap-0"
                    onClick={() => simulate(issue.type)}
                  >
                    <span className="font-bold">{issue.label}</span>
                    <span className="text-xs text-muted-foreground">{issue.hint}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="xs" variant="ghost" onClick={switchRole}>
              <RepeatIcon data-icon="inline-start" />
              Switch to {ROLE_LABEL[other].toLowerCase()}
            </Button>
            {!open && (
              <Button size="xs" variant="ghost" onClick={() => guide.open(role)}>
                <ListChecksIcon data-icon="inline-start" />
                Guided steps
              </Button>
            )}
            <Button size="xs" variant="ghost" onClick={() => setConfirmingReset(true)}>
              <RotateCcwIcon data-icon="inline-start" />
              Reset
            </Button>
          </div>
        )}

        {booking && (
          <ol className="mt-4 grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-6" aria-label={`${booking.id} timeline`}>
            {milestones.map((m) => (
              <li key={m.milestone} className="flex min-w-0 flex-col gap-1">
                <span
                  className={cn("h-1.5 rounded-full", m.reached ? "bg-primary" : "bg-card")}
                  aria-hidden="true"
                />
                <span className={cn("text-xs leading-tight", m.reached ? "font-bold text-ink" : "text-primary-pressed")}>
                  {m.label}
                  <span className="sr-only">{m.reached ? ", done" : ", not yet"}</span>
                </span>
                {m.at && <span className="text-[11px] text-muted-foreground">{formatDemoDate(m.at)}</span>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
