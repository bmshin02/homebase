import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Booking, BookingStatus, Box, BoxStatus } from "../types";
import {
  EVIDENCE_PHOTOS,
  addEvidence,
  barcodeFor,
  boxKindLabel,
  boxLabelText,
  checkStoredBoxes,
  parseBarcode,
  sampleEvidence,
  scanBox,
  scanError,
  scanProgress,
  storePackedBoxes,
} from "./boxes";

const T0 = "2027-06-15T17:00:00.000Z";
const T1 = "2027-07-31T12:00:00.000Z";

function box(n: number, status: BoxStatus = "packed", extra: Partial<Box> = {}): Box {
  const id = `HB-102-0${n}`;
  return {
    id,
    bookingId: "HB-102",
    size: "medium",
    barcode: barcodeFor(id),
    status,
    photos: [],
    history: [{ at: "2027-05-03T10:05:00.000Z", status: "packed" }],
    ...extra,
  };
}

function booking(status: BookingStatus, boxes: Box[] = [box(1), box(2)]): Booking {
  return {
    id: "HB-102",
    listingId: "oakwood-garage",
    studentId: "student-alex",
    hostId: "host-demo",
    startDate: "2027-06-15",
    endDate: "2027-09-15",
    needs: {
      boxes: { small: 0, medium: 2, large: 0 },
      largeItems: {},
      startDate: "2027-06-15",
      endDate: "2027-09-15",
      movingMethod: "self_dropoff",
    },
    estimate: { itemsCuFt: 6, requiredCuFt: 7.2, boxEquivalents: 2, sizeCategory: "small_closet", days: 92, months: 3.07 },
    price: { months: 3.07, storage: 24560, moving: 0, commission: 2947, total: 27507, hostPayout: 24560 },
    status,
    requestedAt: "2027-05-01T10:00:00.000Z",
    respondBy: "2027-05-03T10:00:00.000Z",
    midpointAt: "2027-07-31T12:00:00.000Z",
    checkInDueAt: "2027-08-02T12:00:00.000Z",
    boxes,
    payouts: [],
    timeline: [{ id: "HB-102-ev-1", type: "request", at: "2027-05-01T10:00:00.000Z", actor: "student" }],
  };
}

describe("barcodes and labels", () => {
  it("encodes a box id as HB1:<id> and parses it back", () => {
    expect(barcodeFor("HB-102-03")).toBe("HB1:HB-102-03");
    expect(parseBarcode("HB1:HB-102-03")).toBe("HB-102-03");
    expect(parseBarcode(" hb1:hb-102-03 ")).toBe("HB-102-03");
  });

  it("uses only Code128 / QR alphanumeric characters", () => {
    expect(barcodeFor("HB-123-45")).toMatch(/^[0-9A-Z $%*+\-./:]+$/);
  });

  it("rejects payloads that aren't HomeBase labels", () => {
    expect(parseBarcode("HB-102-03")).toBeNull();
    expect(parseBarcode("HB2:HB-102-03")).toBeNull();
    expect(parseBarcode("")).toBeNull();
  });

  it("names boxes, large items and custom boxes", () => {
    expect(boxLabelText(box(3))).toBe("HB-102-03 · Medium box");
    expect(boxLabelText({ id: "HB-102-04", size: "mini_fridge" })).toBe("HB-102-04 · Mini fridge");
    expect(boxLabelText({ id: "HB-102-05", size: "custom", label: "Guitar case" })).toBe("HB-102-05 · Guitar case");
    expect(boxKindLabel({ size: "custom" })).toBe("Custom box");
    expect(boxKindLabel({ size: "custom", label: "  " })).toBe("Custom box");
    expect(boxKindLabel({ size: "tv" })).toBe("TV");
  });
});

describe("scanBox", () => {
  it("move_in: stores a packed box of a paid booking", () => {
    const b = booking("paid");
    const next = scanBox(b, "HB-102-01", "move_in", T0, { photo: "/demo/evidence/box-on-shelf.svg" });
    const scanned = next.boxes[0];
    expect(scanned.status).toBe("stored");
    expect(scanned.history.at(-1)).toEqual({ at: T0, status: "stored", stage: "move_in" });
    expect(scanned.photos).toEqual(["/demo/evidence/box-on-shelf.svg"]);
    expect(next.boxes[1]).toBe(b.boxes[1]);
    expect(next.timeline.at(-1)).toEqual({
      id: "HB-102-ev-2",
      type: "box_scanned",
      at: T0,
      actor: "homeowner",
      note: "HB-102-01 scanned in with photo",
    });
    // Input unchanged.
    expect(b.boxes[0].status).toBe("packed");
    expect(b.timeline).toHaveLength(1);
  });

  it("move_in: rejected before payment, after move-in, and for a box already stored", () => {
    for (const status of ["requested", "accepted", "signed", "moved_in", "cancelled"] as const) {
      const b = booking(status);
      expect(scanBox(b, "HB-102-01", "move_in", T0)).toBe(b);
    }
    const b = booking("paid", [box(1, "stored"), box(2)]);
    expect(scanError(b, "HB-102-01", "move_in")).toMatch(/stored/);
    expect(scanBox(b, "HB-102-01", "move_in", T0)).toBe(b);
  });

  it("midpoint: records a scan without changing status", () => {
    for (const status of ["moved_in", "midpoint_checked"] as const) {
      const b = booking(status, [box(1, "stored"), box(2, "stored")]);
      const next = scanBox(b, "HB-102-02", "midpoint", T1, { actor: "student" });
      expect(next.boxes[1].status).toBe("stored");
      expect(next.boxes[1].history.at(-1)).toEqual({ at: T1, status: "stored", stage: "midpoint" });
      expect(next.boxes[1].photos).toEqual([]);
      expect(next.timeline.at(-1)).toMatchObject({ type: "box_scanned", actor: "student", note: "HB-102-02 checked at midpoint" });
    }
  });

  it("midpoint: rejected before move-in and for a missing box", () => {
    const paid = booking("paid");
    expect(scanBox(paid, "HB-102-01", "midpoint", T1)).toBe(paid);
    const missing = booking("moved_in", [box(1, "missing"), box(2, "stored")]);
    expect(scanBox(missing, "HB-102-01", "midpoint", T1)).toBe(missing);
  });

  it("return: a box can't be returned before it's stored", () => {
    const packed = booking("paid");
    expect(scanError(packed, "HB-102-01", "return")).not.toBeNull();
    expect(scanBox(packed, "HB-102-01", "return", T1)).toBe(packed);
    const movedIn = booking("moved_in", [box(1, "stored"), box(2, "stored")]);
    expect(scanBox(movedIn, "HB-102-01", "return", T1)).toBe(movedIn);
  });

  it("return: stored → returned once checked in or retrieved", () => {
    for (const status of ["midpoint_checked", "retrieved"] as const) {
      const b = booking(status, [box(1, "stored"), box(2, "returned")]);
      const next = scanBox(b, "HB-102-01", "return", T1);
      expect(next.boxes[0].status).toBe("returned");
      expect(next.boxes[0].history.at(-1)).toEqual({ at: T1, status: "returned", stage: "return" });
      expect(scanBox(b, "HB-102-02", "return", T1)).toBe(b);
    }
  });

  it("rejects unknown boxes", () => {
    const b = booking("paid");
    expect(scanError(b, "HB-999-01", "move_in")).toMatch(/No box/);
    expect(scanBox(b, "HB-999-01", "move_in", T0)).toBe(b);
  });
});

describe("addEvidence", () => {
  it("appends a photo and an evidence_added event", () => {
    const b = booking("paid");
    const next = addEvidence(b, "HB-102-02", "/demo/evidence/garage-shelf.svg", T0, "student");
    expect(next.boxes[1].photos).toEqual(["/demo/evidence/garage-shelf.svg"]);
    expect(next.timeline.at(-1)).toEqual({
      id: "HB-102-ev-2",
      type: "evidence_added",
      at: T0,
      actor: "student",
      note: "Photo of HB-102-02",
    });
    expect(b.boxes[1].photos).toEqual([]);
  });

  it("ignores unknown boxes and empty paths", () => {
    const b = booking("paid");
    expect(addEvidence(b, "HB-999-01", "/demo/evidence/garage-shelf.svg", T0)).toBe(b);
    expect(addEvidence(b, "HB-102-01", " ", T0)).toBe(b);
  });
});

describe("scanProgress", () => {
  it("counts boxes scanned at a stage", () => {
    let b = booking("paid", [box(1), box(2), box(3)]);
    expect(scanProgress(b, "move_in")).toEqual({ scanned: 0, total: 3 });
    b = scanBox(b, "HB-102-02", "move_in", T0);
    expect(scanProgress(b, "move_in")).toEqual({ scanned: 1, total: 3 });
    expect(scanProgress(b, "midpoint")).toEqual({ scanned: 0, total: 3 });
  });

  it("counts a box once however often it's scanned", () => {
    let b = booking("moved_in", [box(1, "stored")]);
    b = scanBox(b, "HB-102-01", "midpoint", T1);
    b = scanBox(b, "HB-102-01", "midpoint", T1);
    expect(scanProgress(b, "midpoint")).toEqual({ scanned: 1, total: 1 });
  });

  it("is 0 of 0 before payment", () => {
    expect(scanProgress(booking("signed", []), "move_in")).toEqual({ scanned: 0, total: 0 });
  });
});

describe("sample evidence", () => {
  it("cycles move-in photos by index and has none at return", () => {
    const n = EVIDENCE_PHOTOS.move_in.length;
    expect(sampleEvidence("move_in", 0)).toBe(EVIDENCE_PHOTOS.move_in[0]);
    expect(sampleEvidence("move_in", n)).toBe(EVIDENCE_PHOTOS.move_in[0]);
    expect(sampleEvidence("move_in", 1)).toBe(EVIDENCE_PHOTOS.move_in[1]);
    expect(sampleEvidence("midpoint", 5)).toBe(EVIDENCE_PHOTOS.midpoint[0]);
    expect(sampleEvidence("return", 0)).toBeUndefined();
  });

  it("points at files in public/", () => {
    for (const p of [...EVIDENCE_PHOTOS.move_in, ...EVIDENCE_PHOTOS.midpoint]) {
      expect(existsSync(join(process.cwd(), "public", p)), p).toBe(true);
    }
  });

  it("storePackedBoxes stores packed boxes with a photo and leaves scanned ones", () => {
    const scanned = box(1, "stored", { photos: ["/demo/evidence/x.svg"] });
    const boxes = storePackedBoxes([scanned, box(2), box(3)], T0);
    expect(boxes[0]).toBe(scanned);
    expect(boxes[1]).toMatchObject({ status: "stored", photos: [EVIDENCE_PHOTOS.move_in[1]] });
    expect(boxes[2].history.at(-1)).toEqual({ at: T0, status: "stored", stage: "move_in" });
  });

  it("checkStoredBoxes adds a midpoint entry and photo to stored boxes not yet checked", () => {
    const checked = box(1, "stored", {
      history: [{ at: T1, status: "stored", stage: "midpoint" }],
    });
    const missing = box(3, "missing");
    const boxes = checkStoredBoxes([checked, box(2, "stored"), missing], T1);
    expect(boxes[0]).toBe(checked);
    expect(boxes[2]).toBe(missing);
    expect(boxes[1].status).toBe("stored");
    expect(boxes[1].photos).toEqual([EVIDENCE_PHOTOS.midpoint[0]]);
    expect(boxes[1].history.at(-1)).toMatchObject({ at: T1, status: "stored", stage: "midpoint" });
  });
});
