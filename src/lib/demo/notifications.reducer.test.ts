/**
 * Notifications, messages and offers through the reducer (issue #28).
 */
import { describe, expect, it } from "vitest";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { DemoState, Role } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) => actions.reduce(demoReducer, start);

const NEEDS: DemoAction = {
  type: "setNeeds",
  patch: { boxes: { small: 0, medium: 6, large: 0 }, largeItems: { suitcase: 1 } },
};
const REQUEST: DemoAction = { type: "requestBooking", listingId: "oakwood-garage" };
const SEED_NOTIFICATIONS = createSeedState().notifications.length;

const newTitles = (s: DemoState, role: Role) =>
  s.notifications.slice(SEED_NOTIFICATIONS).filter((n) => n.role === role).map((n) => n.title);

describe("notifications: happy path", () => {
  const s = run([NEEDS, REQUEST, { type: "advanceTo", milestone: "final_payout" }]);

  it("tells the host every step, in order", () => {
    expect(newTitles(s, "homeowner")).toEqual([
      "New request: 7 boxes, 92 days",
      "Contract signed: HB-102",
      // HB-101 (Jordan's booking on Maria's garage) finishes in the background when the clock passes Jun 12 (#25)
      "60% payout released: $191.76 for HB-101",
      "Booking confirmed: HB-102",
      "Move-in complete: HB-102",
      "40% payout released: $103.89 for HB-102",
      "Retrieval scheduled: HB-102",
      "60% payout released: $155.83 for HB-102",
    ]);
  });

  it("tells the student every step, in order", () => {
    expect(newTitles(s, "student")).toEqual([
      "Maria accepted your request",
      "Contract signed: HB-102",
      "Your boxes are stored",
      "Midpoint report ready",
      "Your host was paid 40% after the midpoint check-in",
      "Your boxes are back",
      "Booking complete: HB-102",
      "Your host was paid 60% after the dispute window closed",
    ]);
  });

  it("links every notification into a portal tab for its role, with unique sequential ids", () => {
    const added = s.notifications.slice(SEED_NOTIFICATIONS);
    for (const n of added) expect(n.href?.startsWith(`/${n.role}/`)).toBe(true);
    expect(added.map((n) => n.id)).toEqual(added.map((_, i) => `notif-${SEED_NOTIFICATIONS + i + 1}`));
  });

  it("unreadNotifications is newest first", () => {
    const unread = createSelectors(s).unreadNotifications("homeowner");
    const times = unread.map((n) => n.at);
    expect([...times].sort().reverse()).toEqual(times);
    expect(unread[0].title).toBe("60% payout released: $155.83 for HB-102");
  });

  it("notifies on decline and cancel", () => {
    const declined = run([REQUEST, { type: "declineRequest", bookingId: "HB-102" }]);
    expect(declined.notifications.at(-1)).toMatchObject({ role: "student", title: "Request declined" });

    const cancelled = run([
      REQUEST,
      { type: "acceptRequest", bookingId: "HB-102" },
      { type: "cancelBooking", bookingId: "HB-102", reason: "Plans changed" },
    ]);
    expect(cancelled.notifications.at(-1)).toMatchObject({
      role: "homeowner",
      title: "Booking cancelled: HB-102",
      href: "/homeowner/bookings",
    });
  });
});

describe("markNotificationsRead", () => {
  it("clears only that role", () => {
    const s = run([REQUEST, { type: "advanceTo", milestone: "acceptance" }]);
    const before = createSelectors(s);
    expect(before.unreadNotifications("student").length).toBeGreaterThan(0);
    const hostUnread = before.unreadNotifications("homeowner");
    expect(hostUnread.length).toBeGreaterThan(0);

    const read = run([{ type: "markNotificationsRead", role: "student" }], s);
    expect(createSelectors(read).unreadNotifications("student")).toEqual([]);
    expect(createSelectors(read).unreadNotifications("homeowner")).toEqual(hostUnread);
  });

  it("returns the same state when nothing is unread", () => {
    const s = run([{ type: "markNotificationsRead", role: "student" }]);
    expect(run([{ type: "markNotificationsRead", role: "student" }], s)).toBe(s);
  });
});

describe("support auto-reply", () => {
  it("answers every message in the role's support thread, keyword-matched", () => {
    const s = run([
      { type: "sendMessage", threadId: "support-student", body: "How do refunds work?" },
      { type: "sendMessage", threadId: "support-student", body: "Also, a box is missing" },
    ]);
    const thread = createSelectors(s).messages("support-student");
    expect(thread.map((m) => m.from)).toEqual(["support", "student", "support", "student", "support"]);
    expect(thread[2].body).toMatch(/cancel from My Bookings/);
    expect(thread[4].body).toMatch(/My Boxes/);
    expect(thread[2]).not.toHaveProperty("senderId");
    expect(thread[2].at).toBe(s.now);
    expect(thread.at(-1)?.id).toBe("msg-10-auto");
  });

  it("answers the host in its own thread with host copy", () => {
    const s = run([
      { type: "setRole", role: "homeowner" },
      { type: "sendMessage", threadId: "support-homeowner", body: "When is my payout?" },
    ]);
    expect(s.messages.at(-1)).toMatchObject({ threadId: "support-homeowner", from: "support" });
    expect(s.messages.at(-1)?.body).toMatch(/Earnings/);
    expect(createSelectors(s).threads("homeowner")[0].lastMessage?.from).toBe("support");
  });

  it("doesn't reply in another role's support thread or to blank messages", () => {
    const wrong = run([{ type: "sendMessage", threadId: "support-homeowner", body: "hi" }]);
    expect(wrong.messages.at(-1)).toMatchObject({ from: "student" });
    const seed = createSeedState();
    expect(run([{ type: "sendMessage", threadId: "support-student", body: "   " }], seed)).toBe(seed);
  });
});

describe("booking thread auto-reply", () => {
  const booked = run([NEEDS, REQUEST]);

  it("the host replies once to the student, with the right sender ids", () => {
    const s = run(
      [
        { type: "sendMessage", threadId: "HB-102", body: "Hi Maria!" },
        { type: "sendMessage", threadId: "HB-102", body: "Is Monday okay?" },
      ],
      booked,
    );
    const thread = createSelectors(s).messages("HB-102");
    expect(thread.map((m) => [m.from, m.senderId])).toEqual([
      ["student", "student-demo"],
      ["homeowner", "host-demo"],
      ["student", "student-demo"],
    ]);
    expect(thread[1].body).toMatch(/^Thanks, Alex!/);
  });

  it("the student replies once to the host", () => {
    const s = run(
      [
        { type: "setRole", role: "homeowner" },
        { type: "sendMessage", threadId: "HB-102", body: "Hi Alex, garage code is on the booking." },
        { type: "sendMessage", threadId: "HB-102", body: "See you Monday." },
      ],
      booked,
    );
    const thread = createSelectors(s).messages("HB-102");
    expect(thread.map((m) => [m.from, m.senderId])).toEqual([
      ["homeowner", "host-demo"],
      ["student", "student-demo"],
      ["homeowner", "host-demo"],
    ]);
    expect(thread[1].body).toBe("Thanks, Maria! Sounds good, see you then.");
  });

  it("Jordan answers the host once in the seed HB-101 thread", () => {
    const s = run([
      { type: "setRole", role: "homeowner" },
      { type: "sendMessage", threadId: "HB-101", body: "See you Monday" },
    ]);
    expect(s.messages.at(-1)).toMatchObject({ threadId: "HB-101", from: "student", senderId: "student-jordan" });
  });

  it("doesn't reply in a thread the sender isn't part of", () => {
    const s = run([{ type: "sendMessage", threadId: "HB-101", body: "hello?" }]);
    expect(s.messages.at(-1)).toMatchObject({ from: "student", body: "hello?" });
  });

  it("thread titles name the other party, the place and the booking", () => {
    const sel = createSelectors(booked);
    expect(sel.threads("student").find((t) => t.id === "HB-102")?.title).toBe("Maria · Oakwood Garage · HB-102");
    expect(sel.threads("homeowner").find((t) => t.id === "HB-102")?.title).toBe("Alex · Oakwood Garage · HB-102");
  });
});

describe("offers", () => {
  it("returns sponsored offers per placement, in a stable order", () => {
    const sel = createSelectors(createSeedState());
    expect(sel.offers("student_overview").map((o) => o.id)).toEqual(["offer-tidewell-packing"]);
    expect(sel.offers("student_overview")).toEqual(sel.offers("student_overview"));
    expect([...sel.offers("student_overview"), ...sel.offers("booking_confirmation")].every((o) => o.sponsored)).toBe(true);
  });

  it("has booking confirmation copy", () => {
    const [offer] = createSelectors(createSeedState()).offers("booking_confirmation");
    expect(offer).toMatchObject({
      id: "offer-brightvale-cover",
      sponsor: "Brightvale Cover",
      title: "Protect your stored items",
      ctaLabel: "See coverage",
      placement: "booking_confirmation",
      sponsored: true,
    });
    expect(offer.body).toMatch(/while they're in storage/);
  });
});
