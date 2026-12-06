"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/portal";
import { buttonVariants } from "@/components/ui/button";
import {
  estimateSpace,
  formatCents,
  sizeCategoryLabel,
  useDemo,
  type LargeItemKind,
  type Match,
  type MovingMethod,
} from "@/lib/demo";
import { EstimateInput } from "./estimate-input";

const ListingsMap = dynamic(() => import("./listings-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-80 items-center justify-center rounded-3xl border border-border bg-primary-tint text-sm text-muted-foreground lg:h-[28rem]">
      Loading map…
    </div>
  ),
});

const sizes = ["small", "medium", "large"] as const;
const largeItems: Record<LargeItemKind, string> = {
  suitcase: "Suitcases",
  mini_fridge: "Mini fridges",
  bike: "Bikes",
  desk_chair: "Desk chairs",
  lamp: "Lamps",
  tv: "TVs",
  rug: "Rugs",
  mattress_topper: "Mattress toppers",
};
const field = "grid min-w-0 gap-1 text-sm font-bold";
const control =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function validDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function HomepageSearch() {
  const params = useSearchParams();
  const { actions } = useDemo();
  const boxes = params.get("boxes");
  const startDate = params.get("startDate");
  const endDate = params.get("endDate");
  const moving = params.get("moving")?.replaceAll("-", "_");
  const movingMethod = moving === "self_drop_off" ? "self_dropoff" : moving;

  useEffect(() => {
    if (boxes === null && startDate === null && endDate === null && movingMethod === undefined) return;
    const count = Number(boxes);
    actions.setNeeds({
      ...(boxes && Number.isSafeInteger(count) && count >= 0
        ? { boxes: { small: 0, medium: count, large: 0 }, largeItems: {} }
        : {}),
      ...(validDate(startDate) ? { startDate } : {}),
      ...(validDate(endDate) ? { endDate } : {}),
      ...(movingMethod === "self_dropoff" || movingMethod === "host_pickup" || movingMethod === "partner_movers"
        ? { movingMethod }
        : {}),
    });
  }, [actions, boxes, startDate, endDate, movingMethod]);

  return null;
}

function ListingCard({
  match,
  highlighted,
  onHighlight,
}: {
  match: Match;
  highlighted: boolean;
  onHighlight(id: string | null): void;
}) {
  const { listing, price, recommended, reasonText } = match;
  return (
    <li
      id={`listing-${listing.id}`}
      tabIndex={-1}
      onMouseEnter={() => onHighlight(listing.id)}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => onHighlight(listing.id)}
      onBlur={() => onHighlight(null)}
      className={`scroll-mt-6 overflow-hidden rounded-3xl border bg-card transition-shadow ${highlighted ? "border-primary shadow-float ring-2 ring-sun" : "border-border"}`}
    >
      {listing.photos[0] && (
        <div className="relative aspect-2/1 bg-primary-tint">
          <Image src={listing.photos[0]} alt="" fill sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        </div>
      )}
      <div className="grid gap-2 p-4">
        {recommended && <p className="text-sm font-bold text-primary">HomeRobo pick</p>}
        <h3 className="text-xl font-semibold">{listing.title}</h3>
        <p className="text-sm text-muted-foreground">
          {listing.neighborhood} · {listing.distanceMiles} mi from campus
        </p>
        <p className="font-bold">{formatCents(price.total)} total</p>
        <p className="text-sm">{reasonText}</p>
        <Link href={`/listings/${encodeURIComponent(listing.id)}`} className="w-fit font-bold text-primary underline underline-offset-4">
          View space<span className="sr-only"> at {listing.title}</span>
        </Link>
      </div>
    </li>
  );
}

export function FindStorage() {
  const { state, actions, selectors } = useDemo();
  const { needs, campus, movingOptions } = state;
  const datesValid = validDate(needs.startDate) && validDate(needs.endDate) && needs.startDate < needs.endDate;
  const estimate = estimateSpace(needs);
  const matches = datesValid && estimate.boxEquivalents > 0 ? selectors.matches() : [];
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  return (
    <>
      <PageHeader title="Find Storage" description={`Compare local storage near ${campus.name}.`} />
      <section className="grid gap-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <h2 className="text-2xl font-semibold">Space calculator</h2>
        <EstimateInput />
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="mb-2 font-bold">Box capacity</legend>
          {sizes.map((size) => (
            <label key={size} className={field}>
              <span className="capitalize">{size} boxes</span>
              <input className={control} type="number" min="0" step="1" value={needs.boxes[size]} onChange={(event) => {
                actions.setNeeds({ boxes: { ...needs.boxes, [size]: Math.max(0, Math.floor(Number(event.target.value))) } });
              }} />
            </label>
          ))}
        </fieldset>
        <details>
          <summary className="w-fit cursor-pointer font-bold text-primary">Large items</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.entries(largeItems) as [LargeItemKind, string][]).map(([kind, label]) => (
              <label key={kind} className={field}>
                {label}
                <input className={control} type="number" min="0" step="1" value={needs.largeItems[kind] ?? 0} onChange={(event) => {
                  actions.setNeeds({ largeItems: { ...needs.largeItems, [kind]: Math.max(0, Math.floor(Number(event.target.value))) } });
                }} />
              </label>
            ))}
          </div>
        </details>
        <p className="rounded-xl bg-sun-tint p-3 text-sm">
          Estimated space <strong>{estimate.requiredCuFt} cu ft</strong> · {sizeCategoryLabel(estimate.sizeCategory)}
        </p>
        <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="mb-2 font-bold">Dates and filters</legend>
          <label className={field}>
            Near campus
            <input className={control} value={campus.name} readOnly />
          </label>
          <label className={field}>
            Start date
            <input className={control} type="date" value={needs.startDate} onChange={(event) => actions.setNeeds({ startDate: event.target.value })} />
          </label>
          <label className={field}>
            End date
            <input className={control} type="date" value={needs.endDate} onChange={(event) => actions.setNeeds({ endDate: event.target.value })} />
          </label>
          <label className={field}>
            Max monthly price ($)
            <input className={control} type="number" min="0" step="0.01" placeholder="Any price" value={needs.maxPricePerMonth === undefined ? "" : needs.maxPricePerMonth / 100} onChange={(event) => {
              actions.setNeeds({ maxPricePerMonth: event.target.value === "" ? undefined : Math.round(Math.max(0, Number(event.target.value)) * 100) });
            }} />
          </label>
          <label className={field}>
            Max distance (mi)
            <input className={control} type="number" min="0" step="0.1" placeholder="Any distance" value={needs.maxDistanceMiles ?? ""} onChange={(event) => {
              actions.setNeeds({ maxDistanceMiles: event.target.value === "" ? undefined : Math.max(0, Number(event.target.value)) });
            }} />
          </label>
          <label className={field}>
            Moving method
            <select className={control} value={needs.movingMethod} onChange={(event) => actions.setNeeds({ movingMethod: event.target.value as MovingMethod })}>
              {movingOptions.map((option) => <option key={option.method} value={option.method}>{option.label}</option>)}
            </select>
          </label>
        </fieldset>
      </section>

      <section className="mt-8 grid gap-4">
        <div className="rounded-2xl bg-primary-tint p-4">
          <h2 className="text-xl font-semibold">HomeRobo recommendations</h2>
          <p>Matched to your requirements.</p>
        </div>
        <p role="status" className="font-bold">{matches.length} {matches.length === 1 ? "match" : "matches"}</p>
        {matches.length ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ul className="grid gap-4 sm:grid-cols-2">
              {matches.map((match) => (
                <ListingCard
                  key={match.listing.id}
                  match={match}
                  highlighted={highlightedId === match.listing.id}
                  onHighlight={setHighlightedId}
                />
              ))}
            </ul>
            <ListingsMap
              campus={campus}
              matches={matches}
              highlightedId={highlightedId}
              onHighlight={setHighlightedId}
              onSelect={(id) => {
                const card = document.getElementById(`listing-${id}`);
                card?.scrollIntoView({ behavior: "smooth", block: "center" });
                card?.focus({ preventScroll: true });
              }}
            />
          </div>
        ) : (
          <div className="rounded-3xl border border-border bg-card p-6">
            <h3 className="text-xl font-semibold">No spaces match</h3>
            <p className="mt-2">
              {!datesValid ? "Choose an end date after your start date." : estimate.boxEquivalents === 0
                ? "Add at least one box or large item."
                : "Try adjusting your dates, reducing your box count, or clearing optional filters."}
            </p>
            <button type="button" className={buttonVariants({ variant: "outline", className: "mt-4" })} onClick={() => {
              actions.setNeeds({ maxPricePerMonth: undefined, maxDistanceMiles: undefined, requiredFeatures: [], movingMethod: "self_dropoff" });
            }}>
              Clear filters
            </button>
          </div>
        )}
      </section>
    </>
  );
}
