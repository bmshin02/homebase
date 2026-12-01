/**
 * Fictional sample data (issue #6). No real people, addresses or photos of real homes.
 */
import type { DemoState } from "./types";
import { notImplemented } from "./engine/notImplemented";

export const DEMO_STATE_VERSION = 1;

/** A fresh copy of the original sample state. `reset()` restores exactly this. */
export function createSeedState(): DemoState {
  return notImplemented("#6");
}
