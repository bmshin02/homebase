/** Boxes through the store (#27): barcode scans, move-in and photo evidence. */
import { describe, expect, it } from "vitest";
import { scanProgress } from "./engine/boxes";
import { demoReducer, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import type { Booking, DemoState } from "./types";

const run = (actions: DemoAction[], start: DemoState = createSeedState()) => actions.reduce(demoReducer, start);

const booking = (state: DemoState, id = "HB-102"): Booking => {
  const found = state.bookings.find((b) => b.id === id);
  if (!found) throw new Error(`no booking ${id}`);
  return found;
};

const PAID: DemoAction[] = [
  {
    type: "setNeeds",
    patch: {
      boxes: { small: 0, medium: 3, large: 0 },
      largeItems: { suitcase: 1 },
      customBoxes: [{ label: "Guitar case", lengthIn: 48, widthIn: 18, heightIn: 6, count: 1 }],
    },
  },
  { type: "requestBooking", listingId: "oakwood-garage" },
  { type: "acceptRequest", bookingId: "HB-102" },
  { type: "signContract", bookingId: "HB-102", signerName: "Maria", signerRole: "homeowner" },
  { type: "signContract", bookingId: "HB-102", signerName: "Alex" },
  { type: "pay", bookingId: "HB-102" },
];

describe("scanning boxes in", () => {
  it("pay creates barcoded boxes, including custom ones", () => {
    const s = run(PAID);
    expect(booking(s).boxes.map((b) => [b.id, b.size, b.barcode])).toEqual([
      ["HB-102-01", "medium", "HB1:HB-102-01"],
      ["HB-102-02", "medium", "HB1:HB-102-02"],
      ["HB-102-03", "medium", "HB1:HB-102-03"],
      ["HB-102-04", "suitcase", "HB1:HB-102-04"],
      ["HB-102-05", "custom", "HB1:HB-102-05"],
    ]);
    expect(booking(s).boxes[4].label).toBe("Guitar case");
  });

  it("scanning every box of a paid booking moves it in, with a photo per box", () => {
    let s = run([...PAID, { type: "setRole", role: "homeowner" }]);
    const ids = booking(s).boxes.map((b) => b.id);
    for (const boxId of ids.slice(0, -1)) s = run([{ type: "scanBox", boxId, stage: "move_in" }], s);
    expect(booking(s).status).toBe("paid");
    expect(scanProgress(booking(s), "move_in")).toEqual({ scanned: ids.length - 1, total: ids.length });

    s = run([{ type: "scanBox", boxId: ids.at(-1)!, stage: "move_in" }], s);
    const b = booking(s);
    expect(b.status).toBe("moved_in");
    expect(b.movedInAt).toBe(s.now);
    expect(scanProgress(b, "move_in")).toEqual({ scanned: ids.length, total: ids.length });
    for (const box of b.boxes) {
      expect(box.status).toBe("stored");
      expect(box.photos).toHaveLength(1);
      expect(box.history.filter((h) => h.stage === "move_in")).toHaveLength(1);
    }
    const types = b.timeline.map((e) => e.type);
    expect(types.filter((t) => t === "box_scanned")).toHaveLength(ids.length);
    expect(types.at(-1)).toBe("move_in");
    expect(b.timeline.find((e) => e.type === "box_scanned")?.actor).toBe("homeowner");
  });

  it("advanceTo(move_in) stores every box with move-in evidence", () => {
    const s = run([...PAID, { type: "advanceTo", milestone: "move_in" }]);
    const b = booking(s);
    expect(b.status).toBe("moved_in");
    for (const box of b.boxes) {
      expect(box.status).toBe("stored");
      expect(box.history.at(-1)).toMatchObject({ status: "stored", stage: "move_in" });
      expect(box.photos).toHaveLength(1);
      expect(box.photos[0]).toMatch(/^\/demo\/evidence\//);
    }
  });

  it("advanceTo(move_in) after scanning some boxes doesn't double up evidence", () => {
    const s = run([
      ...PAID,
      { type: "scanBox", boxId: "HB-102-01", stage: "move_in" },
      { type: "advanceTo", milestone: "move_in" },
    ]);
    const b = booking(s);
    expect(b.status).toBe("moved_in");
    for (const box of b.boxes) {
      expect(box.photos).toHaveLength(1);
      expect(box.history.filter((h) => h.stage === "move_in")).toHaveLength(1);
    }
  });

  it("midpoint check-in adds a photo to every stored box", () => {
    const s = run([...PAID, { type: "advanceTo", milestone: "midpoint" }]);
    expect(scanProgress(booking(s), "midpoint")).toEqual({ scanned: 5, total: 5 });
    for (const box of booking(s).boxes) expect(box.photos).toHaveLength(2);
  });
});

describe("invalid scans don't change state", () => {
  it("before payment, unknown boxes, repeated scans and returns before storage", () => {
    const signed = run(PAID.slice(0, -1));
    expect(run([{ type: "scanBox", boxId: "HB-102-01", stage: "move_in" }], signed)).toBe(signed);

    const paid = run(PAID);
    for (const action of [
      { type: "scanBox", boxId: "HB-999-01", stage: "move_in" },
      { type: "scanBox", boxId: "HB-102-01", stage: "return" },
      { type: "scanBox", boxId: "HB-102-01", stage: "midpoint" },
      { type: "addEvidence", boxId: "HB-999-01", photo: "/demo/evidence/box-on-shelf.svg" },
    ] as DemoAction[]) {
      expect(run([action], paid)).toBe(paid);
    }

    const once = run([{ type: "scanBox", boxId: "HB-102-01", stage: "move_in" }], paid);
    expect(run([{ type: "scanBox", boxId: "HB-102-01", stage: "move_in" }], once)).toBe(once);
  });

  it("a box can't be returned before the midpoint check-in", () => {
    const movedIn = run([...PAID, { type: "advanceTo", milestone: "move_in" }]);
    expect(run([{ type: "scanBox", boxId: "HB-102-01", stage: "return" }], movedIn)).toBe(movedIn);
    const checked = run([{ type: "submitCheckIn", bookingId: "HB-102" }], movedIn);
    const returned = run([{ type: "scanBox", boxId: "HB-102-01", stage: "return" }], checked);
    expect(booking(returned).boxes[0].status).toBe("returned");
  });
});

describe("evidence and the seed", () => {
  it("addEvidence adds a photo and a timeline event as the current role", () => {
    const paid = run(PAID);
    const s = run([{ type: "addEvidence", boxId: "HB-102-02", photo: "/demo/evidence/garage-shelf.svg" }], paid);
    expect(booking(s).boxes[1].photos).toEqual(["/demo/evidence/garage-shelf.svg"]);
    expect(booking(s).timeline.at(-1)).toMatchObject({ type: "evidence_added", actor: "student" });
  });

  it("HB-101 boxes have barcodes and move-in and midpoint photos", () => {
    const hb101 = booking(createSeedState(), "HB-101");
    for (const box of hb101.boxes) {
      expect(box.barcode).toBe(`HB1:${box.id}`);
      expect(box.photos).toHaveLength(2);
    }
    expect(scanProgress(hb101, "midpoint")).toEqual({ scanned: 13, total: 13 });
  });
});
