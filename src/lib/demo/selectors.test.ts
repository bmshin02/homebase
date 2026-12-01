import { describe, expect, it } from "vitest";
import { demoReducer } from "./reducer";
import { createSeedState } from "./seed";
import { createSelectors } from "./selectors";

describe("selectors on the seed", () => {
  const state = createSeedState();
  const selectors = createSelectors(state);

  it("gives Maria's dashboard the HB-101 numbers", () => {
    const overview = selectors.homeownerOverview();
    expect(overview.earnings).toEqual({ total: 34000, paid: 13600, pending: 20400 });
    expect(overview.occupancyPct).toBe(65);
    expect(overview.activeBookings).toBe(1);
    expect(overview.pendingRequests).toEqual([]);
    expect(overview.tasks).toEqual([
      expect.objectContaining({ title: "Retrieval: Booking HB-101", href: "/homeowner/inventory" }),
    ]);
  });

  it("gives the student an empty overview", () => {
    expect(selectors.studentOverview()).toEqual({
      activeBookings: 0,
      storedBoxes: 0,
      percentElapsed: 0,
      activeBooking: null,
      activeListing: null,
      nextActions: [],
    });
  });

  it("matches active listings that cover the dates", () => {
    const matches = selectors.matches();
    const ids = matches.map((m) => m.listing.id);
    expect(matches.length).toBeGreaterThan(0);
    expect(ids).not.toContain("willow-closet"); // paused
    expect(ids).not.toContain("juniper-room"); // opens in July
    expect(ids).not.toContain("sycamore-garage"); // ends mid-August
    const oakwood = matches.find((m) => m.listing.id === "oakwood-garage");
    expect(oakwood?.reasonText).toMatch(/1\.2 miles from campus/);
  });

  it("looks things up by id", () => {
    expect(selectors.listingById("oakwood-garage")?.title).toBe("Oakwood Garage");
    expect(selectors.bookingById("HB-101")?.status).toBe("midpoint_checked");
    expect(selectors.bookingById("nope")).toBeUndefined();
    expect(selectors.activeBooking()).toBeNull();
  });

  it("lists unread notifications for a role, newest first", () => {
    const unread = selectors.unreadNotifications("student");
    expect(unread.map((n) => n.id)).toEqual(["notif-student-1", "notif-student-2"]);
    expect(selectors.unreadNotifications("homeowner").map((n) => n.id)).toEqual(["notif-homeowner-1"]);
  });

  it("lists only the HB-101 retrieval as an upcoming deadline", () => {
    const deadlines = selectors.upcomingDeadlines();
    expect(deadlines).toEqual([
      { id: "HB-101-homeowner-midpoint_checked", bookingId: "HB-101", role: "homeowner", label: "Retrieval", dueAt: "2027-06-10T18:00:00.000Z" },
    ]);
    expect(selectors.upcomingDeadlines("student")).toEqual([]);
  });
});

describe("selectors during a booking", () => {
  it("shows the request to both sides with deadlines sorted by due date", () => {
    let state = demoReducer(createSeedState(), { type: "requestBooking", listingId: "oakwood-garage" });
    const selectors = createSelectors(state);

    const student = selectors.studentOverview();
    expect(student.activeBookings).toBe(0); // requested isn't active yet
    expect(student.nextActions).toEqual([
      expect.objectContaining({ title: "Waiting for host response", dueAt: "2027-05-21T11:00:00.000Z" }),
    ]);

    const host = selectors.homeownerOverview();
    expect(host.pendingRequests.map((b) => b.id)).toEqual(["HB-102"]);
    expect(host.tasks[1]).toMatchObject({ title: "Respond to request: Booking HB-102", href: "/homeowner/requests" });

    const deadlines = selectors.upcomingDeadlines("homeowner");
    expect(deadlines.map((d) => d.label)).toEqual(["Respond to request", "Retrieval"]);

    state = demoReducer(state, { type: "advanceTo", milestone: "move_in" });
    const after = createSelectors(state);
    expect(after.studentOverview().activeBooking?.id).toBe("HB-102");
    expect(after.studentOverview().activeListing?.id).toBe("oakwood-garage");
    expect(after.homeownerOverview().tasks.map((t) => t.title)).toContain("Required check-in: Booking HB-102");
    expect(after.upcomingDeadlines("homeowner")).toEqual([
      expect.objectContaining({ bookingId: "HB-102", label: "Midpoint check-in due" }),
    ]);
  });
});
