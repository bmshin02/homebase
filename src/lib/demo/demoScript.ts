/**
 * Guided demo steps (issue #13): Student 01–06 and Host 01–06 from the blueprint.
 */
import type { DemoState, DemoStep, Role } from "./types";
import { notImplemented } from "./engine/notImplemented";

export function stepsFor(role: Role): DemoStep[] {
  void role;
  return notImplemented("#13");
}

/** The first step for `role` that isn't done yet, or null when all are done. */
export function currentStep(state: DemoState, role: Role): DemoStep | null {
  void state;
  void role;
  return notImplemented("#13");
}
