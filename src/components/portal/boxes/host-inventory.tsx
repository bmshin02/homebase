"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { CameraIcon, CheckIcon, LoaderCircleIcon, ScanLineIcon } from "lucide-react";
import {
  EVIDENCE_PHOTOS,
  boxKindLabel,
  formatDemoDate,
  parseBarcode,
  scanError,
  scanProgress,
  useDemo,
  type Booking,
  type Box,
  type ScanStage,
} from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { Countdown, EmptyState, InfoCard, PageHeader, StatusBadge, getTab } from "@/components/portal";
import { BoxStatusChip } from "./box-status";

const SCAN_MS = 650;

/** Which scan a booking is waiting for, by status. */
function stageFor(booking: Booking): ScanStage | null {
  switch (booking.status) {
    case "paid":
      return "move_in";
    case "moved_in":
      return "midpoint";
    case "midpoint_checked":
      return "return";
    default:
      return null;
  }
}

const STAGE_COPY: Record<ScanStage, { title: string; body: string; button: string; done: string }> = {
  move_in: {
    title: "Move-in: scan each box in",
    body: "Scan the label on every box as the student drops it off. A photo is saved with each scan.",
    button: "Scan in",
    done: "Scanned in",
  },
  midpoint: {
    title: "Midpoint check-in",
    body: "Check every box is still there, add a photo, then submit. 40% of your payout is released.",
    button: "Check",
    done: "Checked",
  },
  return: {
    title: "Return boxes",
    body: "Scan each box as you hand it back, then confirm the retrieval. The final 60% follows after the 48-hour dispute window.",
    button: "Hand back",
    done: "Returned",
  },
};

/** Homeowner → Inventory & check-ins (issue #32): scans, photos, midpoint check-in and returns. */
export function HostInventory() {
  const { state, selectors } = useDemo();
  const tab = getTab("homeowner", "inventory");
  const bookings = state.bookings
    .filter((b) => b.hostId === state.homeowner.id && b.boxes.length > 0 && b.status !== "cancelled")
    .sort((a, b) => Number(stageFor(b) !== null) - Number(stageFor(a) !== null) || b.id.localeCompare(a.id));

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      {bookings.length === 0 ? (
        <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
      ) : (
        <div className="grid gap-8">
          {bookings.map((booking) => (
            <BookingInventory
              key={booking.id}
              booking={booking}
              place={selectors.listingById(booking.listingId)?.title ?? "Your space"}
              student={state.people.concat(state.student).find((p) => p.id === booking.studentId)?.firstName ?? "Student"}
            />
          ))}
        </div>
      )}
    </>
  );
}

function BookingInventory({ booking, place, student }: { booking: Booking; place: string; student: string }) {
  const { state, actions } = useDemo();
  const [scanning, setScanning] = useState<string[]>([]);
  const stage = stageFor(booking);
  const copy = stage ? STAGE_COPY[stage] : null;
  const progress = stage ? scanProgress(booking, stage) : null;
  const missing = booking.boxes.filter((b) => b.status === "missing");
  const scannable = stage ? booking.boxes.filter((b) => !scanError(booking, b.id, stage)) : [];

  const scan = (ids: string[]) => {
    if (!stage || ids.length === 0) return;
    setScanning((s) => [...s, ...ids]);
    window.setTimeout(() => {
      for (const id of ids) actions.scanBox(id, stage);
      setScanning((s) => s.filter((id) => !ids.includes(id)));
    }, SCAN_MS);
  };

  const boxList = (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {booking.boxes.map((box) => (
              <li key={box.id}>
                <InventoryBox
                  box={box}
                  stage={stage}
                  scanning={scanning.includes(box.id)}
                  canScan={stage !== null && !scanError(booking, box.id, stage)}
                  onScan={() => scan([box.id])}
                  onPhoto={() => actions.addEvidence(box.id, EVIDENCE_PHOTOS.midpoint[0])}
                />
              </li>
            ))}
          </ul>
  );

  const allChecked = stage === "midpoint" && progress !== null && progress.scanned === progress.total;
  const allReturned = stage === "return" && booking.boxes.every((b) => b.status !== "stored");

  return (
    <InfoCard
      title={`${place} · ${booking.id}`}
      description={`${student} · ${booking.boxes.length} items`}
      action={<StatusBadge status={booking.status} />}
    >
      {stage && copy && progress ? (
        <div className="mb-5 rounded-lg bg-primary-tint p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-heading text-lg font-medium text-primary">{copy.title}</h3>
              <p className="mt-1 max-w-xl text-sm text-ink">{copy.body}</p>
            </div>
            {stage === "midpoint" && <Countdown to={booking.checkInDueAt} now={state.now} label="Due in" />}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-sm font-bold text-ink">
              {progress.scanned} of {progress.total} {copy.done.toLowerCase()}
            </p>
            <Button size="sm" variant="outline" disabled={scannable.length === 0} onClick={() => scan(scannable.map((b) => b.id))}>
              <ScanLineIcon data-icon="inline-start" />
              Scan all
            </Button>
            {stage === "midpoint" && (
              <Button size="sm" disabled={!allChecked} onClick={() => actions.submitCheckIn(booking.id)}>
                Submit check-in
              </Button>
            )}
            {stage === "return" && (
              <Button size="sm" disabled={!allReturned} onClick={() => actions.completeRetrieval(booking.id)}>
                Confirm retrieval
              </Button>
            )}
          </div>
          <LabelScanner booking={booking} stage={stage} onScan={(id) => scan([id])} />
          {missing.length > 0 && (
            <p className="mt-3 rounded-md bg-error-tint px-3 py-2 text-sm text-destructive">
              {missing.map((b) => b.id).join(", ")} {missing.length === 1 ? "is" : "are"} missing. Resolve it in Help &amp; settings to finish.
            </p>
          )}
        </div>
      ) : (
        <StatusNote booking={booking} />
      )}

      {booking.status === "completed" ? (
        <details>
          <summary className="w-fit cursor-pointer text-sm font-bold text-primary">Show {booking.boxes.length} items</summary>
          <div className="mt-3">{boxList}</div>
        </details>
      ) : (
        boxList
      )}
    </InfoCard>
  );
}

function InventoryBox({
  box,
  stage,
  scanning,
  canScan,
  onScan,
  onPhoto,
}: {
  box: Box;
  stage: ScanStage | null;
  scanning: boolean;
  canScan: boolean;
  onScan(): void;
  onPhoto(): void;
}) {
  const photo = box.photos.at(-1);
  const doneThisStage = stage !== null && box.history.some((h) => h.stage === stage);
  return (
    <article className="flex h-full gap-3 rounded-lg border border-border bg-background p-3">
      {photo ? (
        <Image src={photo} alt="" width={72} height={72} className="size-18 shrink-0 rounded-md object-cover" />
      ) : (
        <div className="flex size-18 shrink-0 items-center justify-center rounded-md bg-surface-sunk text-[11px] text-muted-foreground">No photo</div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate font-bold text-ink">{boxKindLabel(box)}</p>
          <BoxStatusChip status={box.status} />
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          {box.id} · {box.photos.length} photo{box.photos.length === 1 ? "" : "s"}
        </p>
        <div className="mt-auto flex flex-wrap gap-1.5">
          {stage && !doneThisStage && (
            <Button size="xs" disabled={!canScan || scanning} onClick={onScan} aria-label={`${STAGE_COPY[stage].button} ${box.id}`}>
              {scanning ? <LoaderCircleIcon data-icon="inline-start" className="animate-spin" /> : <ScanLineIcon data-icon="inline-start" />}
              {scanning ? "Scanning…" : STAGE_COPY[stage].button}
            </Button>
          )}
          {stage && doneThisStage && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
              <CheckIcon className="size-3.5" strokeWidth={3} aria-hidden="true" />
              {STAGE_COPY[stage].done}
            </span>
          )}
          {stage === "midpoint" && box.status === "stored" && (
            <Button size="xs" variant="ghost" onClick={onPhoto} aria-label={`Add photo of ${box.id}`}>
              <CameraIcon data-icon="inline-start" />
              Photo
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Type or paste a label payload ("HB1:HB-102-03") to scan that box. */
function LabelScanner({ booking, stage, onScan }: { booking: Booking; stage: ScanStage; onScan(id: string): void }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const id = parseBarcode(value);
    if (!id) return setMessage("That isn't a HomeBase label. Labels look like HB1:" + (booking.boxes[0]?.id ?? "HB-102-01") + ".");
    const error = scanError(booking, id, stage);
    if (error) return setMessage(error);
    onScan(id);
    setValue("");
    setMessage(`Scanned ${id}`);
  };
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 gap-1 text-xs font-bold text-ink sm:max-w-xs">
        Scan a label
        <input
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setMessage(null);
          }}
          placeholder={`HB1:${booking.boxes[0]?.id ?? "HB-102-01"}`}
          className="min-h-9 rounded-lg border border-input bg-card px-3 font-mono text-sm font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
      </label>
      <Button size="sm" type="submit" variant="outline">
        Scan
      </Button>
      {message && (
        <p role="status" className="w-full text-xs text-ink">
          {message}
        </p>
      )}
    </form>
  );
}

function StatusNote({ booking }: { booking: Booking }) {
  const { state } = useDemo();
  let text: ReactNode = null;
  if (booking.status === "retrieved" && booking.disputeWindowEndsAt) {
    text = (
      <>
        All boxes handed back on {booking.retrievedAt ? formatDemoDate(booking.retrievedAt) : "retrieval"}. The final 60% is released when the
        dispute window closes: <Countdown to={booking.disputeWindowEndsAt} now={state.now} label="in" className="inline-flex" />. Use Advance
        time in the demo bar to skip ahead.
      </>
    );
  } else if (booking.status === "completed") {
    text = "Stay complete. Both payouts are released and the space is free again.";
  } else if (["requested", "accepted", "signed"].includes(booking.status)) {
    text = "Boxes get labels once the student pays.";
  }
  return text ? <p className="mb-5 rounded-lg bg-surface-sunk px-4 py-3 text-sm text-ink">{text}</p> : null;
}
