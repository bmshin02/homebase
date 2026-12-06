"use client";

import { useEffect, useRef } from "react";
import type { Circle, Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { type Campus, type Match } from "@/lib/demo";

/** Radius of the "somewhere around here" circle. Listings only ever store an approximate point. */
const APPROX_RADIUS_M = 300;

/** Compact pin label: "$516" (the card shows the exact total). */
const pinLabel = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;

/**
 * Leaflet + OpenStreetMap map for Find Storage (issue #31). Loaded only in the browser
 * (next/dynamic with ssr: false). One price pin per match on its approximate location,
 * with a soft circle so it never reads as an exact address. Hovering a pin highlights the
 * card and vice versa; clicking a pin calls onSelect. The list next to it is the keyboard
 * and screen-reader path; pins are skipped by Tab, the zoom buttons stay usable.
 */
export default function ListingsMap({
  campus,
  matches,
  highlightedId,
  onHighlight,
  onSelect,
}: {
  campus: Campus;
  matches: Match[];
  highlightedId: string | null;
  onHighlight(id: string | null): void;
  onSelect(id: string): void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layers = useRef<{ markers: Map<string, Marker>; circles: Circle[] }>({ markers: new Map(), circles: [] });
  const handlers = useRef({ onHighlight, onSelect });
  useEffect(() => {
    handlers.current = { onHighlight, onSelect };
  });

  function drawPins(L: typeof import("leaflet")) {
    const m = map.current;
    if (!m) return;
    layers.current.markers.forEach((mk) => mk.remove());
    layers.current.circles.forEach((c) => c.remove());
    layers.current = { markers: new Map(), circles: [] };
    const points: [number, number][] = [[campus.location.lat, campus.location.lng]];
    for (const { listing, price } of matches) {
      const at: [number, number] = [listing.approxLocation.lat, listing.approxLocation.lng];
      points.push(at);
      const circle = L.circle(at, {
        radius: APPROX_RADIUS_M,
        className: "hb-approx-circle",
        weight: 1,
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(m);
      const marker = L.marker(at, {
        icon: L.divIcon({ className: "", html: `<span class="hb-price-pin">${pinLabel(price.total)}</span>`, iconSize: undefined }),
        keyboard: false,
        title: `${listing.title}, about ${pinLabel(price.total)} total`,
      })
        .on("mouseover", () => handlers.current.onHighlight(listing.id))
        .on("mouseout", () => handlers.current.onHighlight(null))
        .on("click", () => handlers.current.onSelect(listing.id))
        .addTo(m);
      layers.current.markers.set(listing.id, marker);
      layers.current.circles.push(circle);
    }
    if (points.length > 1) m.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 15 });
  }

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !el.current || map.current) return;
      const m = L.map(el.current, { scrollWheelZoom: false, zoomControl: true }).setView(
        [campus.location.lat, campus.location.lng],
        13,
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      L.marker([campus.location.lat, campus.location.lng], {
        icon: L.divIcon({ className: "", html: `<span class="hb-campus-pin">${campus.name}</span>`, iconSize: undefined }),
        keyboard: false,
        interactive: false,
      }).addTo(m);
      map.current = m;
      drawPins(L);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      layers.current = { markers: new Map(), circles: [] };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create once; pins update below
  }, [campus.location.lat, campus.location.lng, campus.name]);

  // Redraw pins when the matches change.
  const key = matches.map((m) => `${m.listing.id}:${m.price.total}`).join("|");
  useEffect(() => {
    if (!map.current) return;
    void import("leaflet").then((L) => drawPins(L));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key captures the matches
  }, [key]);

  // Highlight follows the cards.
  useEffect(() => {
    for (const [id, marker] of layers.current.markers) {
      marker.getElement()?.querySelector(".hb-price-pin")?.classList.toggle("is-active", id === highlightedId);
      if (id === highlightedId) marker.setZIndexOffset(1000);
      else marker.setZIndexOffset(0);
    }
  }, [highlightedId, key]);

  return (
    <figure className="min-w-0 overflow-hidden rounded-3xl border border-border bg-card lg:sticky lg:top-6">
      <figcaption className="p-4 text-sm">
        <span className="font-bold">Approximate locations near {campus.name}.</span>{" "}
        <span className="text-muted-foreground">Exact addresses are shared after booking.</span>
      </figcaption>
      <div ref={el} role="region" aria-label="Map of approximate listing locations. The list of spaces has the same information." className="h-80 w-full bg-primary-tint lg:h-[28rem]" />
    </figure>
  );
}
