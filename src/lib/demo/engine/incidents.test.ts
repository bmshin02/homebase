import { describe, expect, it } from "vitest";
import { createSeedState } from "../seed";
import type { Booking, BookingStatus, Incident, IncidentType } from "../types";
import {
  canSimulateIssue,
  DEFAULT_RESOLUTION,
  describeIncident,
  hasOpenIncident,
  markBoxMissing,
  missingBoxCandidate,
  nextIncidentId,
  openIncidents,
  resolveIncident,
  restoreMissingBox,
} from "./incidents";

const NOW = "2027-04-20T17:00:00.000Z";

/** Seed HB-101: midpoint_checked, 13 stored boxes, 40% released. */
function hb101(overrides: Partial<Booking> = {}): Booking {
  const booking = createSeedState().bookings.find((b) => b.id === "HB-101")!;
  return { ...booking, ...overrides };
}

function incident(overrides: Partial<Incident> = {}): Incident {
  return {
    id: "INC-1",
    bookingId: "HB-101",
    type: "missing_box",
    status: "open",
    openedAt: NOW,
    description: "Missing",
    ...overrides,
  };
}

const STATUSES: BookingStatus[] = [
  "requested",
  "accepted",
  "declined",
  "signed",
  "paid",
  "moved_in",
  "midpoint_checked",
  "retrieved",
  "completed",
  "cancelled",
];

describe("openIncidents / hasOpenIncident / nextIncidentId", () => {
  const incidents = [
    incident(),
    incident({ id: "INC-2", status: "resolved" }),
    incident({ id: "INC-3", bookingId: "HB-102", type: "overdue_checkin" }),
  ];

  it("lists open incidents, optionally for one booking", () => {
    expect(openIncidents({ incidents }).map((i) => i.id)).toEqual(["INC-1", "INC-3"]);
    expect(openIncidents({ incidents }, "HB-102").map((i) => i.id)).toEqual(["INC-3"]);
    expect(openIncidents({ incidents: [] })).toEqual([]);
  });

  it("checks for an open incident of a type on a booking", () => {
    expect(hasOpenIncident(incidents, "HB-101", "missing_box")).toBe(true);
    expect(hasOpenIncident(incidents, "HB-101", "overdue_checkin")).toBe(false);
    expect(hasOpenIncident([incident({ status: "resolved" })], "HB-101", "missing_box")).toBe(false);
  });

  it("numbers incidents after the highest id", () => {
    expect(nextIncidentId([])).toBe("INC-1");
    expect(nextIncidentId(incidents)).toBe("INC-4");
    expect(nextIncidentId([incident({ id: "INC-9" })])).toBe("INC-10");
  });
});

describe("canSimulateIssue", () => {
  const expected: Record<IncidentType, BookingStatus[]> = {
    missing_box: ["moved_in", "midpoint_checked", "retrieved", "completed"],
    overdue_checkin: ["moved_in", "midpoint_checked"],
    cancellation: ["requested", "accepted", "signed", "paid", "moved_in", "midpoint_checked"],
  };
  for (const type of Object.keys(expected) as IncidentType[]) {
    for (const status of STATUSES) {
      const allowed = expected[type].includes(status);
      it(`${type} is ${allowed ? "allowed" : "blocked"} when ${status}`, () => {
        expect(canSimulateIssue(hb101({ status }), type, [])).toBe(allowed);
      });
    }
  }

  it("blocks a second open incident of the same type on the same booking", () => {
    const booking = hb101();
    expect(canSimulateIssue(booking, "missing_box", [incident()])).toBe(false);
    expect(canSimulateIssue(booking, "missing_box", [incident({ status: "resolved" })])).toBe(true);
    expect(canSimulateIssue(booking, "missing_box", [incident({ bookingId: "HB-102" })])).toBe(true);
    expect(canSimulateIssue(booking, "overdue_checkin", [incident()])).toBe(true);
  });

  it("needs a box to lose and a final payout not yet released", () => {
    expect(canSimulateIssue(hb101({ boxes: [] }), "missing_box", [])).toBe(false);
    const paidOut = hb101({
      status: "completed",
      payouts: hb101().payouts.map((p) => ({ ...p, status: "released" as const, releasedAt: NOW })),
    });
    expect(canSimulateIssue(paidOut, "missing_box", [])).toBe(false);
  });
});

describe("missing boxes", () => {
  it("picks the last stored box, else the last returned one", () => {
    const booking = hb101();
    expect(missingBoxCandidate(booking)?.id).toBe("HB-101-13");
    const returned = hb101({ boxes: booking.boxes.map((b) => ({ ...b, status: "returned" as const })) });
    expect(missingBoxCandidate(returned)?.id).toBe("HB-101-13");
    const packed = hb101({ boxes: booking.boxes.map((b) => ({ ...b, status: "packed" as const })) });
    expect(missingBoxCandidate(packed)).toBeUndefined();
  });

  it("marks a box missing and restores its earlier status without mutating", () => {
    const booking = hb101();
    const snapshot = structuredClone(booking);
    const missing = markBoxMissing(booking, "HB-101-13", "INC-1", NOW);
    expect(booking).toEqual(snapshot);
    const box = missing.boxes.at(-1)!;
    expect(box.status).toBe("missing");
    expect(box.history.at(-1)).toEqual({ at: NOW, status: "missing", note: "INC-1" });
    expect(missing.boxes.filter((b) => b.status === "missing")).toHaveLength(1);

    const restored = restoreMissingBox(missing, "HB-101-13", "Found it", NOW);
    expect(restored.boxes.at(-1)?.status).toBe("stored");
    expect(restored.boxes.at(-1)?.history.at(-1)).toEqual({ at: NOW, status: "stored", note: "Found it" });
  });

  it("restores a box as returned once the booking has been retrieved", () => {
    const missing = markBoxMissing(hb101(), "HB-101-13", "INC-1", NOW);
    const restored = restoreMissingBox({ ...missing, status: "completed" }, "HB-101-13", "Found", NOW);
    expect(restored.boxes.at(-1)?.status).toBe("returned");
  });

  it("leaves boxes that aren't missing alone", () => {
    const booking = hb101();
    expect(restoreMissingBox(booking, "HB-101-13", "x", NOW).boxes).toEqual(booking.boxes);
  });
});

describe("describeIncident", () => {
  it("names the box and the held 60%", () => {
    const booking = hb101();
    const text = describeIncident("missing_box", booking, { box: booking.boxes.at(-1), hostName: "Taylor" });
    expect(text).toMatch(/^Box HB-101-13 \(medium\) wasn't found/);
    expect(text).toMatch(/60% final payout stays held/);
  });

  it("explains an overdue check-in holds the 40%", () => {
    expect(describeIncident("overdue_checkin", hb101({ status: "moved_in" }), { hostName: "Taylor" })).toMatch(
      /hasn't been submitted\. The 40% midpoint payout stays held/,
    );
  });

  it("explains a host cancellation with its refund", () => {
    const text = describeIncident("cancellation", hb101(), { hostName: "Taylor", refundText: "Refund of $10." });
    expect(text).toBe("Taylor had to cancel HB-101: the host's space is no longer available. Refund of $10.");
  });
});

describe("resolveIncident", () => {
  it("resolves only the open incident with that id", () => {
    const incidents = [incident(), incident({ id: "INC-2" })];
    const next = resolveIncident(incidents, "INC-1", "Found", NOW);
    expect(next[0]).toMatchObject({ status: "resolved", resolvedAt: NOW, resolution: "Found" });
    expect(next[1]).toBe(incidents[1]);
    expect(incidents[0].status).toBe("open");
  });

  it("has a default resolution for every type", () => {
    expect(Object.keys(DEFAULT_RESOLUTION).sort()).toEqual(["cancellation", "missing_box", "overdue_checkin"]);
  });
});
