"use client";

/**
 * Demo store: <DemoProvider> and useDemo() (contract from issue #5, real store from #12).
 *
 * State lives in a small external store read with useSyncExternalStore:
 * - Actions update it synchronously, so several actions called back-to-back in one
 *   handler see each other's results (`const id = actions.requestBooking(x); actions.acceptRequest(id);`).
 * - The server render and hydration use the seed state, so there's no hydration mismatch.
 *   Saved state is loaded from localStorage once the provider mounts.
 * - Every change is saved to localStorage. Storage errors (private mode, blocked, full)
 *   are ignored: the demo keeps working in memory.
 */
import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { nextBookingId } from "./engine/booking";
import { demoReducer, newListingId, type DemoAction } from "./reducer";
import { DEMO_STATE_VERSION, createSeedState } from "./seed";
import { createSelectors } from "./selectors";
import type { DemoActions, DemoContextValue, DemoState } from "./types";

/** localStorage key for the saved demo state. */
const DEMO_STORAGE_KEY = "homebase-demo";

function loadSavedState(): DemoState | null {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DemoState> | null;
    if (!parsed || typeof parsed !== "object" || parsed.version !== DEMO_STATE_VERSION) return null;
    return parsed as DemoState;
  } catch {
    return null;
  }
}

function saveState(state: DemoState): void {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable or full: keep going in memory.
  }
}

interface DemoStore {
  getState(): DemoState;
  getServerState(): DemoState;
  subscribe(listener: () => void): () => void;
  dispatch(action: DemoAction): void;
}

function createDemoStore(persist: boolean): DemoStore {
  const seed = createSeedState();
  let state = seed;
  let loaded = false;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((listener) => listener());

  /** Loads saved state once, on the client, after mount (first subscribe or action). */
  const ensureLoaded = () => {
    if (!persist || loaded || typeof window === "undefined") return;
    loaded = true;
    const saved = loadSavedState();
    if (saved) {
      state = saved;
      emit();
    }
  };

  return {
    getState: () => state,
    getServerState: () => seed,
    subscribe(listener) {
      listeners.add(listener);
      ensureLoaded();
      return () => {
        listeners.delete(listener);
      };
    },
    dispatch(action) {
      ensureLoaded();
      const next = demoReducer(state, action);
      if (next === state) return;
      state = next;
      if (persist) saveState(state);
      emit();
    },
  };
}

function createActions(store: DemoStore): DemoActions {
  const { dispatch, getState } = store;
  return {
    setRole: (role) => dispatch({ type: "setRole", role }),
    signIn: (role) => dispatch({ type: "signIn", role }),
    signOut: () => dispatch({ type: "signOut" }),
    setNeeds: (patch) => dispatch({ type: "setNeeds", patch }),
    requestBooking: (listingId) => {
      const id = nextBookingId(getState().bookings);
      dispatch({ type: "requestBooking", listingId });
      return getState().bookings.some((b) => b.id === id) ? id : "";
    },
    acceptRequest: (bookingId) => dispatch({ type: "acceptRequest", bookingId }),
    declineRequest: (bookingId) => dispatch({ type: "declineRequest", bookingId }),
    signContract: (bookingId, signerName, signerRole) => dispatch({ type: "signContract", bookingId, signerName, signerRole }),
    pay: (bookingId) => dispatch({ type: "pay", bookingId }),
    scanBox: (boxId, stage) => dispatch({ type: "scanBox", boxId, stage }),
    addEvidence: (boxId, photo) => dispatch({ type: "addEvidence", boxId, photo }),
    submitCheckIn: (bookingId) => dispatch({ type: "submitCheckIn", bookingId }),
    scheduleMoveIn: (bookingId, at) => dispatch({ type: "scheduleMoveIn", bookingId, at }),
    scheduleRetrieval: (bookingId, at) => dispatch({ type: "scheduleRetrieval", bookingId, at }),
    completeRetrieval: (bookingId) => dispatch({ type: "completeRetrieval", bookingId }),
    advanceTo: (milestone) => dispatch({ type: "advanceTo", milestone }),
    simulateIssue: (incidentType, bookingId) => dispatch({ type: "simulateIssue", incidentType, bookingId }),
    cancelBooking: (bookingId, reason) => dispatch({ type: "cancelBooking", bookingId, reason }),
    resolveIssue: (incidentId, resolution) => dispatch({ type: "resolveIssue", incidentId, resolution }),
    upsertListing: (draft) => {
      const id = draft.id ?? newListingId(getState(), draft.title);
      dispatch({ type: "upsertListing", draft: { ...draft, id } });
      return getState().listings.some((l) => l.id === id) ? id : "";
    },
    setListingActive: (listingId, active) => dispatch({ type: "setListingActive", listingId, active }),
    sendMessage: (threadId, body) => dispatch({ type: "sendMessage", threadId, body }),
    markNotificationsRead: (role) => dispatch({ type: "markNotificationsRead", role }),
    reset: () => dispatch({ type: "reset" }),
  };
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children, persist = true }: { children: ReactNode; persist?: boolean }) {
  const [store] = useState(() => createDemoStore(persist));
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getServerState);
  const actions = useMemo(() => createActions(store), [store]);
  const selectors = useMemo(() => createSelectors(state), [state]);

  const value = useMemo<DemoContextValue>(() => ({ state, actions, selectors }), [state, actions, selectors]);

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

/** Read demo state, call actions, and use selectors. Must be inside <DemoProvider>. */
export function useDemo(): DemoContextValue {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo() must be used inside <DemoProvider>");
  return value;
}
