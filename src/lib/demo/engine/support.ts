/**
 * Canned replies that make the demo inbox feel alive (issue #28). Pure, no randomness:
 * the same message always gets the same reply.
 *
 * - Support threads ("support-<role>"): every message gets one reply from "support",
 *   chosen by keyword (first topic that matches wins).
 * - Booking threads: the other party answers once per thread with a short friendly line.
 */
import { DISPUTE_WINDOW_HOURS, PAYOUT_SPLIT } from "../config";
import type { Role } from "../types";

export type SupportTopic = "refund" | "box" | "payout" | "access" | "default";

/** Checked in order; the first topic with a matching keyword wins. */
const TOPIC_KEYWORDS: [SupportTopic, RegExp][] = [
  ["refund", /\b(refund\w*|cancel\w*)\b/],
  ["box", /\b(box\w*|missing|lost|damaged?|broken)\b/],
  ["payout", /\b(payout\w*|payment\w*|pay|paid|charge\w*|money|earnings?)\b/],
  ["access", /\b(access|drop[- ]?off\w*|pick[- ]?up\w*|address|key\w*|code|gate|garage door)\b/],
];

export function supportTopic(body: string): SupportTopic {
  const text = body.toLowerCase();
  return TOPIC_KEYWORDS.find(([, re]) => re.test(text))?.[0] ?? "default";
}

const midPct = Math.round(PAYOUT_SPLIT.midpoint * 100);
const finalPct = Math.round(PAYOUT_SPLIT.final * 100);

const REPLIES: Record<SupportTopic, Record<Role, string>> = {
  refund: {
    student:
      "You can cancel from My Bookings. The refund follows the policy on your booking and goes back to your original payment method. If something unusual happened, tell us here and we'll take a look.",
    homeowner:
      "If you need to cancel, do it from Requests & Bookings so the student is told right away. HomeBase handles the student's refund; any payout already released stays yours.",
  },
  box: {
    student:
      "Sorry about that! Every box has a barcode and a scan history in My Boxes. If one is missing or damaged, report an issue on the booking and we'll hold the host's final payout until it's sorted.",
    homeowner:
      "Check the scan history for each box in Inventory & Check-ins. If a box is missing or damaged, report it there with a photo and we'll work it out with the student.",
  },
  payout: {
    student: `Your payment is held by HomeBase, not the host. We release ${midPct}% after the midpoint check-in and ${finalPct}% once the ${DISPUTE_WINDOW_HOURS}-hour dispute window after retrieval closes. See it all in Payments.`,
    homeowner: `Payouts come in two parts: ${midPct}% after your midpoint check-in and ${finalPct}% once the ${DISPUTE_WINDOW_HOURS}-hour dispute window after retrieval closes. Track them in Earnings.`,
  },
  access: {
    student:
      "Drop-off and pickup times are agreed with your host in the booking thread. The exact address shows on your booking once it's paid.",
    homeowner:
      "Agree drop-off and pickup times with the student in the booking thread. They only see your exact address after the booking is paid.",
  },
  default: {
    student:
      "Thanks for reaching out! A HomeBase teammate will follow up here shortly. In the meantime, the FAQ covers bookings, payments and boxes.",
    homeowner:
      "Thanks for reaching out! A HomeBase teammate will follow up here shortly. In the meantime, the FAQ covers requests, check-ins and payouts.",
  },
};

/** Support's reply to a message `role` sent in its support thread. */
export function supportReply(role: Role, body: string): string {
  return REPLIES[supportTopic(body)][role];
}

/** The other party's one-time reply in a booking thread. `toName` is who they're answering. */
export function bookingThreadReply(from: Role, toName: string): string {
  return from === "homeowner"
    ? `Thanks, ${toName}! Got your message. I'll reply properly once I'm home tonight.`
    : `Thanks, ${toName}! Sounds good, see you then.`;
}

/** Support thread id for a role. */
export function supportThreadId(role: Role): string {
  return `support-${role}`;
}
