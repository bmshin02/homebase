import { describe, expect, it } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { createSelectors } from "@/lib/demo/selectors";
import { demoReducer } from "@/lib/demo/reducer";
import { guideProgress, isOnStepPage } from "./progress";

const stepsFor = (role: "student" | "homeowner") => createSelectors(createSeedState()).steps(role);

describe("guideProgress", () => {
  it("starts at step 01 on fresh sample data", () => {
    const p = guideProgress(stepsFor("student"), createSeedState());
    expect(p).toMatchObject({ done: 0, total: 6 });
    expect(p.current?.number).toBe(1);
  });

  it("matches the engine's current step after the whole student story", () => {
    const s = demoReducer(createSeedState(), { type: "advanceTo", milestone: "final_payout" });
    const student = guideProgress(stepsFor("student"), s);
    expect(student.current?.id ?? null).toBe(createSelectors(s).currentStep("student")?.id ?? null);
    expect(student.doneFlags).toHaveLength(6);
  });

  it("a reset returns both roles to step 01", () => {
    let s = demoReducer(createSeedState(), { type: "advanceTo", milestone: "midpoint" });
    s = demoReducer(s, { type: "reset" });
    expect(guideProgress(stepsFor("student"), s).current?.number).toBe(1);
    expect(guideProgress(stepsFor("homeowner"), s).current?.number).toBe(1);
  });
});

describe("isOnStepPage", () => {
  it("matches the exact page, with or without a trailing slash", () => {
    expect(isOnStepPage("/student/boxes", "/student/boxes")).toBe(true);
    expect(isOnStepPage("/student/boxes/", "/student/boxes")).toBe(true);
    expect(isOnStepPage("/student", "/student/boxes")).toBe(false);
  });
});
