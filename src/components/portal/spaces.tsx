"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { PauseIcon, PencilIcon, PlayIcon, PlusIcon } from "lucide-react";
import {
  formatCents,
  formatDemoDate,
  HOMEOWNER_FEE_RATE,
  netHomeownerStorage,
  useDemo,
  type Listing,
  type ListingDraft,
  type ListingFeature,
  type MovingMethod,
  type SpaceType,
} from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmptyState } from "./empty-state";
import { InfoCard } from "./info-card";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";

const SPACE_TYPES: { value: SpaceType; label: string }[] = [
  { value: "closet", label: "Closet" },
  { value: "room", label: "Spare room" },
  { value: "garage", label: "Garage" },
  { value: "basement", label: "Basement" },
  { value: "attic", label: "Attic" },
];

const FEATURES: { value: ListingFeature; label: string }[] = [
  { value: "indoor", label: "Indoor" },
  { value: "climate_controlled", label: "Climate controlled" },
  { value: "ground_floor", label: "Ground floor" },
  { value: "enclosed", label: "Enclosed" },
  { value: "locked", label: "Locked" },
  { value: "flexible_access", label: "Flexible access" },
];

const SAMPLE_PHOTOS = [
  "/demo/listings/oakwood-garage.svg",
  "/demo/listings/willow-closet.svg",
  "/demo/listings/cedar-basement.svg",
  "/demo/listings/juniper-room.svg",
  "/demo/listings/aspen-attic.svg",
  "/demo/listings/maple-indoor.svg",
];

const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-sm font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Months between two ISO dates, at least 0 (30-day months like the pricing engine). */
function monthsBetween(from: string, to: string): number {
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
  return Math.max(0, Math.round((days / 30) * 100) / 100);
}

/** Homeowner → My spaces (issue #34): list, add, edit, pause and resume listings. */
export function HostSpaces() {
  const { state } = useDemo();
  const tab = getTab("homeowner", "spaces");
  const listings = state.listings.filter((l) => l.hostId === state.homeowner.id);
  const [editing, setEditing] = useState<Listing | "new" | null>(null);

  return (
    <>
      <PageHeader
        title={tab.label}
        description={tab.description}
        action={
          editing === null && (
            <Button onClick={() => setEditing("new")}>
              <PlusIcon data-icon="inline-start" />
              Add a space
            </Button>
          )
        }
      />
      <div className="grid gap-6">
        {editing !== null && (
          <SpaceForm key={editing === "new" ? "new" : editing.id} listing={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        )}
        {listings.length === 0 && editing === null ? (
          <EmptyState title={tab.empty.title} body={tab.empty.body} action={tab.empty.action} />
        ) : (
          listings.map((l) => <SpaceCard key={l.id} listing={l} onEdit={() => setEditing(l)} />)
        )}
      </div>
    </>
  );
}

function SpaceCard({ listing, onEdit }: { listing: Listing; onEdit(): void }) {
  const { state, actions } = useDemo();
  const active = state.bookings.filter(
    (b) => b.listingId === listing.id && ["accepted", "signed", "paid", "moved_in", "midpoint_checked"].includes(b.status),
  );
  const used = active.reduce((n, b) => n + b.estimate.boxEquivalents, 0);
  const occupancy = listing.capacityBoxes ? Math.min(100, Math.round((used / listing.capacityBoxes) * 100)) : 0;
  const potential = netHomeownerStorage(Math.round(listing.pricePerMonth * monthsBetween(listing.availableFrom, listing.availableTo)));

  return (
    <article className="grid gap-5 rounded-lg border border-border bg-card p-5 sm:grid-cols-[200px_minmax(0,1fr)] sm:p-6">
      <Image
        src={listing.photos[0] ?? SAMPLE_PHOTOS[0]}
        alt=""
        width={400}
        height={260}
        className={cn("aspect-[4/3] w-full rounded-md object-cover", !listing.isActive && "opacity-60 grayscale")}
      />
      <div className="grid content-start gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-xl font-medium">{listing.title}</h2>
            <p className="text-sm text-muted-foreground">
              {SPACE_TYPES.find((t) => t.value === listing.spaceType)?.label} · {listing.neighborhood} · {listing.distanceMiles} mi from campus
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-extrabold",
              listing.isActive ? "bg-success-tint text-success" : "bg-surface-sunk text-muted-foreground",
            )}
          >
            {listing.isActive ? "Listed" : "Paused"}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Stat label="Rate" value={`${formatCents(listing.pricePerMonth)}/mo`} />
          <Stat label="Capacity" value={`${listing.capacityBoxes} boxes`} />
          <Stat label="Available" value={`${formatDemoDate(listing.availableFrom)} – ${formatDemoDate(listing.availableTo)}`} />
          <Stat label="Full-window net earnings" value={formatCents(potential)} />
        </dl>
        <div>
          <div className="flex justify-between text-xs font-semibold text-muted-foreground">
            <span>{active.length === 1 ? "1 active booking" : `${active.length} active bookings`}</span>
            <span>{occupancy}% occupied</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-primary-tint">
            <div className="h-full rounded-full bg-primary" style={{ width: `${occupancy}%` }} />
          </div>
        </div>
        {listing.features.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {listing.features.map((f) => (
              <li key={f} className="rounded-full bg-primary-tint px-2.5 py-0.5 text-xs font-bold text-primary-pressed">
                {FEATURES.find((x) => x.value === f)?.label ?? f}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            <PencilIcon data-icon="inline-start" />
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => actions.setListingActive(listing.id, !listing.isActive)}>
            {listing.isActive ? <PauseIcon data-icon="inline-start" /> : <PlayIcon data-icon="inline-start" />}
            {listing.isActive ? "Pause" : "Resume"}
          </Button>
          {listing.isActive && (
            <Link href={`/listings/${encodeURIComponent(listing.id)}`} className={buttonVariants({ size: "sm", variant: "ghost" })}>
              View in search
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="font-bold text-ink">{value}</dd>
    </div>
  );
}

function SpaceForm({ listing, onDone }: { listing: Listing | null; onDone(): void }) {
  const { state, actions } = useDemo();
  const [draft, setDraft] = useState<ListingDraft>(() =>
    listing
      ? {
          id: listing.id,
          title: listing.title,
          spaceType: listing.spaceType,
          description: listing.description,
          photos: listing.photos,
          pricePerMonth: listing.pricePerMonth,
          capacityBoxes: listing.capacityBoxes,
          features: listing.features,
          movingMethods: listing.movingMethods,
          availableFrom: listing.availableFrom,
          availableTo: listing.availableTo,
        }
      : {
          title: "",
          spaceType: "closet",
          description: "",
          photos: [SAMPLE_PHOTOS[1]],
          pricePerMonth: 6000,
          capacityBoxes: 10,
          features: ["indoor", "locked"],
          movingMethods: ["self_dropoff"],
          availableFrom: state.needs.startDate,
          availableTo: state.needs.endDate,
        },
  );
  const set = (patch: Partial<ListingDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  const months = monthsBetween(draft.availableFrom, draft.availableTo);
  const valid = draft.title.trim() && draft.capacityBoxes > 0 && draft.pricePerMonth > 0 && draft.availableFrom < draft.availableTo && draft.movingMethods.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    actions.upsertListing({ ...draft, title: draft.title.trim(), description: draft.description.trim() || `${draft.title.trim()} near campus.` });
    onDone();
  };

  return (
    <InfoCard title={listing ? `Edit ${listing.title}` : "Add a space"} tone="highlight">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-bold text-ink">
          Name
          <input className={field} value={draft.title} onChange={(e) => set({ title: e.target.value })} placeholder="Sunny hall closet" required />
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink">
          Type of space
          <select className={field} value={draft.spaceType} onChange={(e) => set({ spaceType: e.target.value as SpaceType })}>
            {SPACE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink sm:col-span-2">
          Description
          <textarea
            className={cn(field, "min-h-20 py-2")}
            value={draft.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="What it's like, how to get in, anything students should know"
          />
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink">
          Monthly rate ($)
          <input
            className={field}
            type="number"
            min={1}
            step={1}
            value={draft.pricePerMonth / 100}
            onChange={(e) => set({ pricePerMonth: Math.max(0, Math.round(Number(e.target.value) * 100)) })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink">
          Capacity (medium boxes)
          <input
            className={field}
            type="number"
            min={1}
            step={1}
            value={draft.capacityBoxes}
            onChange={(e) => set({ capacityBoxes: Math.max(0, Math.floor(Number(e.target.value))) })}
          />
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink">
          Available from
          <input className={field} type="date" value={draft.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-bold text-ink">
          Available until
          <input className={field} type="date" value={draft.availableTo} onChange={(e) => set({ availableTo: e.target.value })} />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-bold text-ink">Features</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {FEATURES.map((f) => (
              <label key={f.value} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={draft.features.includes(f.value)} onChange={() => set({ features: toggle(draft.features, f.value) })} />
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-bold text-ink">Moving you offer</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {state.movingOptions.map((o) => (
              <label key={o.method} className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={draft.movingMethods.includes(o.method)}
                  onChange={() => set({ movingMethods: toggle<MovingMethod>(draft.movingMethods, o.method) })}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-bold text-ink">Photo (sample set)</legend>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PHOTOS.map((src) => (
              <label
                key={src}
                className={cn(
                  "cursor-pointer overflow-hidden rounded-md border-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                  draft.photos[0] === src ? "border-primary" : "border-transparent",
                )}
              >
                <input type="radio" name="photo" className="sr-only" checked={draft.photos[0] === src} onChange={() => set({ photos: [src] })} />
                <Image src={src} alt={`Sample photo ${src.split("/").pop()?.replace(".svg", "")}`} width={96} height={72} className="h-16 w-24 object-cover" />
              </label>
            ))}
          </div>
        </fieldset>
        <p className="rounded-lg bg-card px-4 py-3 text-sm text-ink sm:col-span-2">
          If it&apos;s booked for the whole window ({months} months), you&apos;d earn about{" "}
          <span className="font-heading text-lg text-primary">{formatCents(netHomeownerStorage(Math.round(draft.pricePerMonth * months)))}</span> after the {HOMEOWNER_FEE_RATE * 100}% homeowner fee.
        </p>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={!valid}>
            {listing ? "Save changes" : "Publish space"}
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </InfoCard>
  );
}
