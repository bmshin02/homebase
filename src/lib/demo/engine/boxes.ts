/**
 * Box labels, barcode scans and photo evidence (issue #27). Pure functions; never mutate
 * the input booking.
 *
 * Barcode payload: `HB1:<box id>`, e.g. "HB1:HB-102-03". "HB1" is the HomeBase label
 * format, version 1. Every character is uppercase, a digit, "-" or ":", so the payload
 * fits Code128 and QR alphanumeric mode as is. Screens render it; `parseBarcode` reads it
 * back to a box id.
 *
 * Scan rules (stage → booking status → box status):
 * - move_in: booking "paid"; box "packed" → "stored"
 * - midpoint: booking "moved_in" or "midpoint_checked"; box "stored" (status unchanged)
 * - return: booking "midpoint_checked" or "retrieved"; box "stored" → "returned"
 * An invalid scan returns the same booking object (check `scanError` for the reason).
 * Every valid scan appends a history entry `{ at, status, stage }` to the box and a
 * "box_scanned" event to the booking timeline.
 */
import type {
  Booking,
  BookingStatus,
  Box,
  BoxStatus,
  ISODateTime,
  ScanStage,
  TimelineEvent,
} from "../types";

// ---------- barcodes and labels ----------

export const BARCODE_PREFIX = "HB1";

/** Scannable payload printed on a box label: "HB1:HB-102-03". */
export function barcodeFor(boxId: string): string {
  return `${BARCODE_PREFIX}:${boxId}`;
}

/** Box id from a scanned payload, or null if it isn't a HomeBase label. */
export function parseBarcode(payload: string): string | null {
  const match = /^HB1:(HB-\d+-\d+)$/.exec(payload.trim().toUpperCase());
  return match ? match[1] : null;
}

const KIND_LABELS: Record<Exclude<Box["size"], "custom">, string> = {
  small: "Small box",
  medium: "Medium box",
  large: "Large box",
  suitcase: "Suitcase",
  mini_fridge: "Mini fridge",
  bike: "Bike",
  desk_chair: "Desk chair",
  lamp: "Lamp",
  tv: "TV",
  rug: "Rug",
  mattress_topper: "Mattress topper",
};

/** What's in the box: "Medium box", "Bike", "Guitar case" (custom label) or "Custom box". */
export function boxKindLabel(box: Pick<Box, "size" | "label">): string {
  if (box.size === "custom") return box.label?.trim() || "Custom box";
  return KIND_LABELS[box.size];
}

/** Human label text, e.g. "HB-102-03 · Medium box". */
export function boxLabelText(box: Pick<Box, "id" | "size" | "label">): string {
  return `${box.id} · ${boxKindLabel(box)}`;
}

// ---------- sample evidence ----------

/** Placeholder "photos" in `public/demo/evidence/`. */
export const EVIDENCE_PHOTOS = {
  move_in: [
    "/demo/evidence/sealed-box-label.svg",
    "/demo/evidence/box-on-shelf.svg",
    "/demo/evidence/garage-shelf.svg",
  ],
  midpoint: ["/demo/evidence/midpoint-check.svg"],
} as const;

/** Sample photo for the box at `index` taken at `stage`, cycling by index; none at return. */
export function sampleEvidence(stage: ScanStage, index: number): string | undefined {
  if (stage === "return") return undefined;
  const photos = EVIDENCE_PHOTOS[stage];
  return photos[Math.abs(Math.trunc(index)) % photos.length];
}

// ---------- scans ----------

interface ScanRule {
  bookingStatuses: readonly BookingStatus[];
  from: BoxStatus;
  to: BoxStatus;
}

export const SCAN_RULES: Record<ScanStage, ScanRule> = {
  move_in: { bookingStatuses: ["paid"], from: "packed", to: "stored" },
  midpoint: { bookingStatuses: ["moved_in", "midpoint_checked"], from: "stored", to: "stored" },
  return: { bookingStatuses: ["midpoint_checked", "retrieved"], from: "stored", to: "returned" },
};

const STAGE_NOTES: Record<ScanStage, string> = {
  move_in: "scanned in",
  midpoint: "checked at midpoint",
  return: "returned",
};

/** Why a scan isn't allowed, or null when it is. */
export function scanError(booking: Booking, boxId: string, stage: ScanStage): string | null {
  const box = booking.boxes.find((b) => b.id === boxId);
  if (!box) return `No box ${boxId} on ${booking.id}`;
  const rule = SCAN_RULES[stage];
  if (!rule.bookingStatuses.includes(booking.status)) {
    return `Can't scan at ${stage} while ${booking.id} is ${booking.status}`;
  }
  if (box.status !== rule.from) return `${boxId} is ${box.status}, not ${rule.from}`;
  return null;
}

export interface ScanOptions {
  /** Photo taken with the scan (appended to the box's photos). */
  photo?: string;
  /** Who scanned, for the timeline. Default "homeowner". */
  actor?: TimelineEvent["actor"];
}

/**
 * Records a scan of `boxId` at `stage`. Returns a new booking, or the same booking object
 * when the scan isn't allowed (see the rules at the top of this file).
 */
export function scanBox(
  booking: Booking,
  boxId: string,
  stage: ScanStage,
  now: ISODateTime,
  options: ScanOptions = {},
): Booking {
  if (scanError(booking, boxId, stage)) return booking;
  const status = SCAN_RULES[stage].to;
  const boxes = booking.boxes.map((box) =>
    box.id === boxId
      ? {
          ...box,
          status,
          photos: options.photo ? [...box.photos, options.photo] : box.photos,
          history: [...box.history, { at: now, status, stage }],
        }
      : box,
  );
  const note = `${boxId} ${STAGE_NOTES[stage]}${options.photo ? " with photo" : ""}`;
  return appendTimeline({ ...booking, boxes }, "box_scanned", now, options.actor ?? "homeowner", note);
}

/**
 * Adds a photo to a box and an "evidence_added" timeline event. Returns the same booking
 * object for an unknown box or an empty photo path.
 */
export function addEvidence(
  booking: Booking,
  boxId: string,
  photo: string,
  now: ISODateTime,
  actor: TimelineEvent["actor"] = "homeowner",
): Booking {
  if (!photo.trim() || !booking.boxes.some((b) => b.id === boxId)) return booking;
  const boxes = booking.boxes.map((box) => (box.id === boxId ? { ...box, photos: [...box.photos, photo] } : box));
  return appendTimeline({ ...booking, boxes }, "evidence_added", now, actor, `Photo of ${boxId}`);
}

/** How many boxes have been scanned at `stage` (at least once), out of all the booking's boxes. */
export function scanProgress(booking: Booking, stage: ScanStage): { scanned: number; total: number } {
  return {
    scanned: booking.boxes.filter((box) => box.history.some((h) => h.stage === stage)).length,
    total: booking.boxes.length,
  };
}

// ---------- bulk steps used by the booking lifecycle ----------

/**
 * Move-in for every box still "packed": status "stored", a "move_in" history entry and a
 * sample photo. Boxes already scanned in are unchanged.
 */
export function storePackedBoxes(boxes: Box[], now: ISODateTime): Box[] {
  return boxes.map((box, i) => {
    if (box.status !== "packed") return box;
    const photo = sampleEvidence("move_in", i);
    return {
      ...box,
      status: "stored",
      photos: photo ? [...box.photos, photo] : box.photos,
      history: [...box.history, { at: now, status: "stored", stage: "move_in" }],
    };
  });
}

/**
 * Midpoint check-in for every stored box not yet scanned at the midpoint: a "midpoint"
 * history entry (status unchanged) and a sample photo.
 */
export function checkStoredBoxes(boxes: Box[], now: ISODateTime): Box[] {
  return boxes.map((box, i) => {
    if (box.status !== "stored" || box.history.some((h) => h.stage === "midpoint")) return box;
    const photo = sampleEvidence("midpoint", i);
    return {
      ...box,
      photos: photo ? [...box.photos, photo] : box.photos,
      history: [...box.history, { at: now, status: "stored", stage: "midpoint", note: "Seen at midpoint check-in" }],
    };
  });
}

function appendTimeline(
  booking: Booking,
  type: TimelineEvent["type"],
  at: ISODateTime,
  actor: TimelineEvent["actor"],
  note: string,
): Booking {
  return {
    ...booking,
    timeline: [...booking.timeline, { id: `${booking.id}-ev-${booking.timeline.length + 1}`, type, at, actor, note }],
  };
}
