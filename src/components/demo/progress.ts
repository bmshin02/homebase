import type { DemoState, DemoStep } from "@/lib/demo";

export interface GuideProgress {
  done: number;
  total: number;
  /** The first step not done yet, or null once all are done. */
  current: DemoStep | null;
  /** Done flag per step, same order as `steps`. */
  doneFlags: boolean[];
}

export function guideProgress(steps: DemoStep[], state: DemoState): GuideProgress {
  const doneFlags = steps.map((step) => step.isDone(state));
  const index = doneFlags.indexOf(false);
  return {
    done: doneFlags.filter(Boolean).length,
    total: steps.length,
    current: index === -1 ? null : steps[index],
    doneFlags,
  };
}

/** True when `pathname` is the page a step happens on. */
export function isOnStepPage(pathname: string, href: string): boolean {
  return pathname === href || pathname === `${href}/`;
}

export const ROLE_LABEL = { student: "Student", homeowner: "Homeowner" } as const;
export const otherRole = (role: "student" | "homeowner") => (role === "student" ? "homeowner" : "student");
export const portalHome = (role: "student" | "homeowner") => (role === "student" ? "/student" : "/homeowner");
