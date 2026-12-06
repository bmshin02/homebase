"use client";

import Image from "next/image";
import { PrinterIcon } from "lucide-react";
import {
  barcodeFor,
  boxKindLabel,
  formatDemoDate,
  scanProgress,
  useDemo,
  type Booking,
  type Box,
} from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { EmptyState, InfoCard, PageHeader, StatusBadge, getTab } from "@/components/portal";
import { BoxStatusCounts } from "../booking-bits";
import { BoxStatusChip, STAGE_LABEL } from "./box-status";
import { Barcode } from "./barcode";

/** Student → My boxes (issue #32): every box with its label, status, photos and history. */
export function StudentBoxes() {
  const { state, selectors } = useDemo();
  const tab = getTab("student", "boxes");
  const bookings = state.bookings
    .filter((b) => b.studentId === state.student.id && b.boxes.length > 0)
    .sort((a, b) => (a.id === state.activeBookingId ? -1 : b.id === state.activeBookingId ? 1 : b.id.localeCompare(a.id)));

  if (bookings.length === 0) {
    return (
      <>
        <PageHeader title={tab.label} description={tab.description} />
        <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="grid gap-8">
        {bookings.map((booking) => (
          <BookingBoxes key={booking.id} booking={booking} place={selectors.listingById(booking.listingId)?.title ?? "Storage space"} />
        ))}
      </div>
    </>
  );
}

function BookingBoxes({ booking, place }: { booking: Booking; place: string }) {
  const moveIn = scanProgress(booking, "move_in");
  return (
    <InfoCard
      title={`${place} · ${booking.id}`}
      description={
        booking.status === "paid"
          ? "Print a label for each box and stick it on before drop-off. The host scans each one in."
          : `${moveIn.scanned} of ${moveIn.total} scanned in at drop-off.`
      }
      action={
        <div className="flex items-center gap-2">
          <StatusBadge status={booking.status} />
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <PrinterIcon data-icon="inline-start" />
            Print labels
          </Button>
        </div>
      }
    >
      <BoxStatusCounts boxes={booking.boxes} />
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {booking.boxes.map((box) => (
          <li key={box.id}>
            <BoxCard box={box} />
          </li>
        ))}
      </ul>
      <LabelSheet booking={booking} place={place} />
    </InfoCard>
  );
}

function BoxCard({ box }: { box: Box }) {
  const photo = box.photos.at(-1);
  return (
    <article className="flex h-full flex-col gap-3 rounded-lg border border-border bg-background p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-heading text-base font-medium text-ink">{boxKindLabel(box)}</h3>
          <p className="font-mono text-xs text-muted-foreground">{box.id}</p>
        </div>
        <BoxStatusChip status={box.status} />
      </div>
      <Barcode value={box.barcode ?? barcodeFor(box.id)} className="rounded-md bg-card p-2" />
      {photo ? (
        <Image src={photo} alt={`Latest photo of ${box.id}`} width={320} height={180} className="aspect-video w-full rounded-md object-cover" />
      ) : (
        <p className="rounded-md bg-surface-sunk px-3 py-6 text-center text-xs text-muted-foreground">No photo yet</p>
      )}
      {box.history.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-bold text-primary">History ({box.history.length})</summary>
          <ol className="mt-2 grid gap-1 border-l-2 border-primary-tint pl-3">
            {box.history.map((h, i) => (
              <li key={i}>
                <span className="font-semibold text-ink">{h.stage ? STAGE_LABEL[h.stage] : h.status}</span>
                {h.note ? ` · ${h.note}` : ""} <span className="text-muted-foreground">· {formatDemoDate(h.at)}</span>
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}

/** Only visible when printing: one cut-out label per box. */
function LabelSheet({ booking, place }: { booking: Booking; place: string }) {
  return (
    <div className="print-sheet hidden print:block">
      <h2 className="mb-4 text-lg font-semibold text-ink">
        HomeBase labels · {booking.id} · {place}
      </h2>
      <div className="grid grid-cols-2 gap-4">
        {booking.boxes.map((box) => (
          <div key={box.id} className="break-inside-avoid rounded-md border-2 border-dashed border-ink p-4">
            <p className="font-heading text-xl font-semibold text-ink">{box.id}</p>
            <p className="text-sm text-ink">{boxKindLabel(box)}</p>
            <Barcode value={box.barcode ?? barcodeFor(box.id)} className="mt-3" />
          </div>
        ))}
      </div>
    </div>
  );
}
