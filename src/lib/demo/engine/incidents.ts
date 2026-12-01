/**
 * Simulated issues and their resolution (issue #26). Pure functions; never mutate input.
 *
 * - missing_box: one stored (or returned) box is marked missing. While the incident is open
 *   the 60% final payout stays held (payouts.ts). Resolving puts the box back.
 * - overdue_checkin: the midpoint check-in is late. While open, the 40% midpoint payout
 *   stays held (payouts.ts). Resolving performs the check-in and releases the 40%.
 * - cancellation: the host cancels the booking (their space is no longer available). The
 *   refund policy (payouts.ts `settleCancellation`) applies at once; resolving closes it.
 *
 * At most one open incident of each type per booking.
 */
import type { Booking, BookingStatus, Box, DemoState, Incident, IncidentType, ISODateTime } from "../types";

/** Reason recorded when a simulated cancellation cancels the booking as the host. */
export const HOST_CANCEL_REASON = "The host's space is no longer available";

/** Statuses each issue can be simulated from. */
const ISSUE_STATUSES: Record<IncidentType, ReadonlySet<BookingStatus>> = {
  missing_box: new Set(["moved_in", "midpoint_checked", "retrieved", "completed"]),
  // midpoint_checked: a check-in that came in late; the 40% may already be out.
  overdue_checkin: new Set(["moved_in", "midpoint_checked"]),
  cancellation: new Set(["requested", "accepted", "signed", "paid", "moved_in", "midpoint_checked"]),
};

/** Open incidents, optionally for one booking, oldest first. */
export function openIncidents(state: Pick<DemoState, "incidents">, bookingId?: string): Incident[] {
  return state.incidents.filter((i) => i.status === "open" && (bookingId === undefined || i.bookingId === bookingId));
}

export function hasOpenIncident(incidents: Incident[], bookingId: string, type: IncidentType): boolean {
  return incidents.some((i) => i.bookingId === bookingId && i.type === type && i.status === "open");
}

/** "INC-<n>", one past the highest existing number. */
export function nextIncidentId(incidents: Incident[]): string {
  let max = 0;
  for (const { id } of incidents) {
    const match = /^INC-(\d+)$/.exec(id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `INC-${max + 1}`;
}

/** The box a missing-box issue picks: the last stored box, else the last returned one. */
export function missingBoxCandidate(booking: Booking): Box | undefined {
  return booking.boxes.findLast((b) => b.status === "stored") ?? booking.boxes.findLast((b) => b.status === "returned");
}

/**
 * Whether `type` can be simulated on `booking`: the status allows it, no open incident of the
 * same type exists, and for a missing box there is a box to lose and the final payout
 * hasn't been released yet.
 */
export function canSimulateIssue(booking: Booking, type: IncidentType, incidents: Incident[]): boolean {
  if (!ISSUE_STATUSES[type].has(booking.status)) return false;
  if (hasOpenIncident(incidents, booking.id, type)) return false;
  if (type === "missing_box") {
    const final = booking.payouts.find((p) => p.milestone === "final");
    return missingBoxCandidate(booking) !== undefined && final?.status !== "released";
  }
  return true;
}

/** Marks `boxId` missing, noting the incident in its history. */
export function markBoxMissing(booking: Booking, boxId: string, incidentId: string, now: ISODateTime): Booking {
  return {
    ...booking,
    boxes: booking.boxes.map((b) =>
      b.id === boxId && b.status !== "missing"
        ? { ...b, status: "missing", history: [...b.history, { at: now, status: "missing", note: incidentId }] }
        : b,
    ),
  };
}

/**
 * Puts a missing box back: "returned" once the booking has been retrieved, otherwise the
 * status it had before it went missing.
 */
export function restoreMissingBox(booking: Booking, boxId: string, note: string, now: ISODateTime): Booking {
  const backHome = booking.status === "retrieved" || booking.status === "completed";
  return {
    ...booking,
    boxes: booking.boxes.map((b) => {
      if (b.id !== boxId || b.status !== "missing") return b;
      const status = backHome ? "returned" : (b.history.findLast((h) => h.status !== "missing")?.status ?? "stored");
      return { ...b, status, history: [...b.history, { at: now, status, note }] };
    }),
  };
}

/** "2027-06-15T17:00:00.000Z" → "Jun 15" (UTC). */
function shortDate(at: ISODateTime): string {
  return new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** One plain sentence for the incident card and notifications. */
export function describeIncident(
  type: IncidentType,
  booking: Booking,
  context: { box?: Box; hostName: string; refundText?: string },
): string {
  switch (type) {
    case "missing_box": {
      const box = context.box;
      const what = box ? `Box ${box.id} (${box.label ?? box.size.replace(/_/g, " ")})` : `A box from ${booking.id}`;
      return `${what} wasn't found at the last scan. The 60% final payout stays held until it's resolved.`;
    }
    case "overdue_checkin":
      return booking.status === "moved_in"
        ? `The midpoint check-in for ${booking.id} was due ${shortDate(booking.checkInDueAt)} and hasn't been submitted. The 40% midpoint payout stays held until it's done.`
        : `The midpoint check-in for ${booking.id} came in after its ${shortDate(booking.checkInDueAt)} deadline.`;
    case "cancellation":
      return `${context.hostName} had to cancel ${booking.id}: ${HOST_CANCEL_REASON.toLowerCase()}.${context.refundText ? ` ${context.refundText}` : ""}`;
  }
}

/** Default resolution text when none is given. */
export const DEFAULT_RESOLUTION: Record<IncidentType, string> = {
  missing_box: "Box found and scanned back in.",
  overdue_checkin: "Midpoint check-in submitted.",
  cancellation: "Refund issued and the booking closed.",
};

/** The incidents with `incidentId` marked resolved at `now`. */
export function resolveIncident(
  incidents: Incident[],
  incidentId: string,
  resolution: string,
  now: ISODateTime,
): Incident[] {
  return incidents.map((i) =>
    i.id === incidentId && i.status === "open" ? { ...i, status: "resolved", resolvedAt: now, resolution } : i,
  );
}
