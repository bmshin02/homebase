"use client";

/**
 * Which guided tour is open, kept per browser (localStorage "homebase-demo-guide").
 * This is UI state only; the demo data itself lives in the demo engine (useDemo()).
 * Storage errors are ignored, so the guide still works in private windows.
 */
import { useSyncExternalStore } from "react";
import type { Role } from "@/lib/demo";

export interface GuideState {
  role: Role;
  /** Collapsed to a small "Step 3 of 6" pill. */
  collapsed: boolean;
}

const KEY = "homebase-demo-guide";
const listeners = new Set<() => void>();
let cache: GuideState | null = null;
let loaded = false;

function read(): GuideState | null {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as GuideState | null;
      if (parsed && (parsed.role === "student" || parsed.role === "homeowner")) {
        cache = { role: parsed.role, collapsed: Boolean(parsed.collapsed) };
      }
    } catch {
      cache = null;
    }
  }
  return cache;
}

function write(next: GuideState | null) {
  cache = next;
  loaded = true;
  try {
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: keep the guide in memory.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const guide = {
  open: (role: Role) => write({ role, collapsed: false }),
  /** Switches an open guide to `role`, keeping it collapsed or expanded. */
  follow: (role: Role) => {
    const current = read();
    if (current && current.role !== role) write({ ...current, role });
  },
  close: () => write(null),
  setCollapsed: (collapsed: boolean) => {
    const current = read();
    if (current) write({ ...current, collapsed });
  },
};

/** The open guide, or null. Always null on the server and during hydration. */
export function useGuide(): GuideState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
