import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS } from "../config";
import { demoReducer } from "../reducer";
import { createSeedState } from "../seed";
import { createSelectors } from "../selectors";
import { findDemoAccount } from "./accounts";

describe("demo accounts", () => {
  it("has one account per role", () => {
    expect(DEMO_ACCOUNTS.map((a) => a.role).sort()).toEqual(["homeowner", "student"]);
  });

  it("finds an account by email and password, ignoring email case and spaces", () => {
    const student = DEMO_ACCOUNTS.find((a) => a.role === "student")!;
    expect(findDemoAccount(student.email, student.password)?.role).toBe("student");
    expect(findDemoAccount(`  ${student.email.toUpperCase()} `, student.password)?.role).toBe("student");
  });

  it("rejects a wrong password, an unknown email and empty input", () => {
    const host = DEMO_ACCOUNTS.find((a) => a.role === "homeowner")!;
    expect(findDemoAccount(host.email, "wrong")).toBeNull();
    expect(findDemoAccount("someone@example.com", host.password)).toBeNull();
    expect(findDemoAccount("", "")).toBeNull();
  });
});

describe("sign in and out", () => {
  it("starts signed out", () => {
    expect(createSeedState().signedIn).toBe(false);
  });

  it("signIn sets the role and signs in; signOut keeps the role", () => {
    const signedIn = demoReducer(createSeedState(), { type: "signIn", role: "homeowner" });
    expect(signedIn).toMatchObject({ signedIn: true, role: "homeowner" });
    expect(demoReducer(signedIn, { type: "signOut" })).toMatchObject({ signedIn: false, role: "homeowner" });
  });

  it("reset restores the sample data but keeps you signed in", () => {
    let state = demoReducer(createSeedState(), { type: "signIn", role: "homeowner" });
    state = demoReducer(state, { type: "requestBooking", listingId: "oakwood-garage" });
    const reset = demoReducer(state, { type: "reset" });
    expect(reset.bookings).toEqual(createSeedState().bookings);
    expect(reset).toMatchObject({ signedIn: true, role: "homeowner" });
  });

  it("account() gives the persona and email for a role, defaulting to the current role", () => {
    const state = demoReducer(createSeedState(), { type: "signIn", role: "homeowner" });
    const selectors = createSelectors(state);
    expect(selectors.account().person.id).toBe(state.homeowner.id);
    expect(selectors.account().email).toBe(DEMO_ACCOUNTS.find((a) => a.role === "homeowner")!.email);
    expect(selectors.account("student").person.id).toBe(state.student.id);
  });
});
