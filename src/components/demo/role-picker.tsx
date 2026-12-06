"use client";

import { useRouter } from "next/navigation";
import { ArrowRightIcon, GraduationCapIcon, HouseIcon, type LucideIcon } from "lucide-react";
import { useDemo, type Role } from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { guide } from "./guide-store";
import { guideProgress, portalHome } from "./progress";

const ROLES: { role: Role; icon: LucideIcon; title: string; blurb: string }[] = [
  {
    role: "student",
    icon: GraduationCapIcon,
    title: "I'm a student",
    blurb: "Find storage near campus, book and pay, label your boxes and get them back in the fall.",
  },
  {
    role: "homeowner",
    icon: HouseIcon,
    title: "I'm a homeowner",
    blurb: "Accept a booking, scan boxes in, do the midpoint check-in and get paid in two parts.",
  },
];

/** The two role cards on /demo. Picking one opens the guided steps and goes to the next step. */
export function RolePicker() {
  const router = useRouter();
  const { state, actions, selectors } = useDemo();

  const start = (role: Role) => {
    actions.signIn(role); // also signs in as that side's demo account
    guide.open(role);
    const current = guideProgress(selectors.steps(role), state).current;
    router.push(current?.href ?? portalHome(role));
  };

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {ROLES.map(({ role, icon: Icon, title, blurb }) => {
        const steps = selectors.steps(role);
        const { done, total } = guideProgress(steps, state);
        return (
          <section id={`${role}-demo`} key={role} className="flex scroll-mt-6 flex-col rounded-xl border border-border bg-card p-6 sm:p-8">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary">
              <Icon className="size-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-heading text-2xl font-medium text-ink">{title}</h2>
            <p className="mt-2 text-muted-foreground">{blurb}</p>
            <ol className="mt-5 flex flex-col gap-1.5 text-sm text-ink">
              {steps.map((step) => (
                <li key={step.id} className="flex gap-2">
                  <span className="w-5 shrink-0 font-bold text-primary tabular-nums">{String(step.number).padStart(2, "0")}</span>
                  {step.title}
                </li>
              ))}
            </ol>
            <div className="mt-auto pt-6">
              <Button
                variant={role === "student" ? "default" : "outline"}
                className="w-full sm:w-auto"
                onClick={() => start(role)}
              >
                {done === 0 ? `Start as ${role}` : done === total ? `Replay the ${role} side` : `Continue as ${role}`}
                <ArrowRightIcon data-icon="inline-end" />
              </Button>
              {done > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {done} of {total} steps done
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
