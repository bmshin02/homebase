import { DEMO_ACCOUNTS } from "../config";
import type { DemoAccount } from "../types";

/** The demo account matching these credentials, or null. Email ignores case and surrounding spaces. */
export function findDemoAccount(
  email: string,
  password: string,
  accounts: DemoAccount[] = DEMO_ACCOUNTS,
): DemoAccount | null {
  const wanted = email.trim().toLowerCase();
  if (!wanted || !password) return null;
  return accounts.find((a) => a.email.toLowerCase() === wanted && a.password === password) ?? null;
}
