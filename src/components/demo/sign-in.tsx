"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, InfoIcon } from "lucide-react";
import { DEMO_ACCOUNTS, findDemoAccount, useDemo, type Role } from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ROLE_LABEL, portalHome } from "./progress";

const field =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3 font-normal text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * Demo sign-in (issue #75). Credentials are checked in the browser against the two
 * demo accounts in config.ts; nothing is sent anywhere and nothing real is created.
 */
export function SignIn() {
  const router = useRouter();
  const { state, actions, selectors } = useDemo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const enter = (role: Role) => {
    actions.signIn(role);
    router.push(portalHome(role));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const account = findDemoAccount(email, password);
    if (!account) {
      setError("That email and password don't match a demo account. Use one of the accounts on this page.");
      return;
    }
    enter(account.role);
  };

  if (state.signedIn) {
    const { person, email: signedInEmail } = selectors.account();
    return (
      <div className="max-w-md rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <Image src={person.avatar} alt="" width={56} height={56} className="rounded-full" />
          <div>
            <p className="font-heading text-2xl font-medium text-ink">Signed in as {person.firstName}</p>
            <p className="text-sm text-muted-foreground">
              {ROLE_LABEL[state.role]} · {signedInEmail}
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={portalHome(state.role)} className={buttonVariants()}>
            Go to my portal
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
          <Button variant="outline" onClick={actions.signOut}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
      <form onSubmit={submit} className="rounded-xl border border-border bg-card p-6 sm:p-8" noValidate>
        <h2 className="font-heading text-2xl font-medium text-ink">Sign in</h2>
        <div className="mt-5 grid gap-4">
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Email
            <input
              className={field}
              type="email"
              autoComplete="off"
              placeholder="alex@homebase.demo"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError(null);
              }}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-bold text-ink">
            Password
            <input
              className={field}
              type="password"
              autoComplete="off"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setError(null);
              }}
            />
          </label>
          {error && (
            <p role="alert" className="rounded-md bg-error-tint px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full">
            Sign in
          </Button>
        </div>
        <p className="mt-5 flex gap-2 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Demo accounts only. This is a prototype with sample data: no real sign-up, bookings or payments.
        </p>
      </form>

      <section aria-labelledby="demo-accounts">
        <h2 id="demo-accounts" className="font-heading text-2xl font-medium text-ink">
          Demo accounts
        </h2>
        <p className="mt-1 text-muted-foreground">Pick a side to sign in, or type the details into the form.</p>
        <ul className="mt-5 grid gap-4">
          {DEMO_ACCOUNTS.map((account) => {
            const { person } = selectors.account(account.role);
            return (
              <li key={account.role} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center">
                <Image src={person.avatar} alt="" width={48} height={48} className="rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">
                    {person.firstName}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {ROLE_LABEL[account.role]}
                      {person.school ? `, ${person.school}` : ""}
                    </span>
                  </p>
                  <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="truncate font-mono text-ink">{account.email}</dd>
                    <dt className="text-muted-foreground">Password</dt>
                    <dd className="font-mono text-ink">{account.password}</dd>
                  </dl>
                </div>
                <Button
                  variant={account.role === "student" ? "default" : "outline"}
                  className="shrink-0"
                  onClick={() => enter(account.role)}
                >
                  Sign in as {person.firstName}
                </Button>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          Want a walkthrough instead?{" "}
          <Link href="/demo" className={cn("font-bold text-primary underline-offset-4 hover:underline")}>
            Try the guided demo
          </Link>
        </p>
      </section>
    </div>
  );
}
