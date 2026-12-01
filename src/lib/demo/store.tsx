"use client";

/**
 * Demo store: <DemoProvider> and useDemo() (contract from issue #5).
 *
 * STUB: this version holds the hard-coded stub state, supports setRole / setNeeds /
 * reset, and treats every other action as a no-op. Issue #12 replaces the internals
 * with the real engine; the exported API stays the same.
 */
import { createContext, useContext, useMemo, useReducer, type ReactNode } from "react";
import { createStubState } from "./stubState";
import type {
  DemoActions,
  DemoContextValue,
  DemoSelectors,
  DemoState,
  Match,
  Role,
  StorageNeeds,
} from "./types";

type StubAction =
  | { type: "setRole"; role: Role }
  | { type: "setNeeds"; patch: Partial<StorageNeeds> }
  | { type: "reset" };

function stubReducer(state: DemoState, action: StubAction): DemoState {
  switch (action.type) {
    case "setRole":
      return { ...state, role: action.role };
    case "setNeeds":
      return { ...state, needs: { ...state.needs, ...action.patch } };
    case "reset":
      return createStubState();
  }
}

const noop = () => {};

function createStubSelectors(state: DemoState): DemoSelectors {
  const matches = (): Match[] =>
    state.listings
      .filter((l) => l.isActive)
      .map((listing, i) => {
        const storage = listing.pricePerMonth * 3;
        const commission = Math.round(storage * 0.12);
        return {
          listing,
          price: { months: 3, storage, moving: 0, commission, total: storage + commission, hostPayout: storage },
          score: 90 - i * 10,
          recommended: i < 2,
          reasons: [`${listing.distanceMiles} miles from campus`],
          reasonText: `${listing.distanceMiles} miles from campus.`,
        };
      });
  return {
    matches,
    listingById: (id) => state.listings.find((l) => l.id === id),
    bookingById: (id) => state.bookings.find((b) => b.id === id),
    activeBooking: () => state.bookings.find((b) => b.id === state.activeBookingId) ?? null,
    studentOverview: () => ({
      activeBookings: 0,
      storedBoxes: 0,
      percentElapsed: 0,
      activeBooking: null,
      activeListing: null,
      nextActions: [],
    }),
    homeownerOverview: () => ({
      earnings: { total: 0, paid: 0, pending: 0 },
      activeBookings: 0,
      occupancyPct: 0,
      pendingRequests: [],
      tasks: [],
    }),
    upcomingDeadlines: () => [],
    unreadNotifications: (role) => state.notifications.filter((n) => n.role === role && !n.read),
    steps: () => [],
    currentStep: () => null,
  };
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(stubReducer, undefined, createStubState);

  const actions = useMemo<DemoActions>(
    () => ({
      setRole: (role) => dispatch({ type: "setRole", role }),
      setNeeds: (patch) => dispatch({ type: "setNeeds", patch }),
      requestBooking: () => "",
      acceptRequest: noop,
      declineRequest: noop,
      signContract: noop,
      pay: noop,
      scanBox: noop,
      addEvidence: noop,
      submitCheckIn: noop,
      scheduleRetrieval: noop,
      completeRetrieval: noop,
      advanceTo: noop,
      simulateIssue: noop,
      resolveIssue: noop,
      upsertListing: () => "",
      setListingActive: noop,
      sendMessage: noop,
      markNotificationsRead: noop,
      reset: () => dispatch({ type: "reset" }),
    }),
    [],
  );

  const value = useMemo<DemoContextValue>(
    () => ({ state, actions, selectors: createStubSelectors(state) }),
    [state, actions],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

/** Read demo state, call actions, and use selectors. Must be inside <DemoProvider>. */
export function useDemo(): DemoContextValue {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo() must be used inside <DemoProvider>");
  return value;
}
