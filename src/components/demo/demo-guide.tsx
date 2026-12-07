"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleCheckIcon,
  CircleIcon,
  ListChecksIcon,
  RepeatIcon,
  RotateCcwIcon,
  WandSparklesIcon,
  XIcon,
} from "lucide-react";
import { useDemo } from "@/lib/demo";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { guide, useGuide } from "./guide-store";
import { ROLE_LABEL, guideProgress, isOnStepPage, otherRole, portalHome } from "./progress";

/**
 * The guided step panel (blueprint p. 8): floats at the bottom right on every page while a
 * tour is open, so it follows the visitor from the portals to public pages like /host.
 * Steps come from the demo script (src/lib/demo/demoScript.ts).
 */
export function DemoGuide() {
  const open = useGuide();
  const pathname = usePathname();
  const router = useRouter();
  const { state, actions, selectors } = useDemo();

  if (!open || pathname === "/demo" || pathname === "/demo/autoplay") return null;

  const role = open.role;
  const steps = selectors.steps(role);
  const { done, total, current, doneFlags } = guideProgress(steps, state);
  const finished = current === null;

  const doItForMe = () => {
    if (!current?.autoplay) return;
    current.autoplay(actions, state);
  };

  const switchRole = () => {
    const next = otherRole(role);
    actions.setRole(next);
    guide.open(next);
    const nextStep = guideProgress(selectors.steps(next), state).current;
    router.push(nextStep?.href ?? portalHome(next));
  };

  const startOver = () => {
    actions.reset();
    actions.setRole(role);
    router.push(steps[0]?.href ?? portalHome(role));
  };

  if (open.collapsed) {
    return (
      <button
        type="button"
        onClick={() => guide.setCollapsed(false)}
        className="fixed right-4 bottom-4 z-40 flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-extrabold text-primary shadow-float transition-colors hover:bg-primary-tint sm:right-6 sm:bottom-6"
        aria-label={`Open the ${ROLE_LABEL[role].toLowerCase()} demo guide`}
      >
        <ListChecksIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />
        {finished ? "Demo complete" : `Step ${current.number} of ${total}`}
        <ChevronUpIcon className="size-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <aside
      aria-label={`${ROLE_LABEL[role]} demo guide`}
      className="fixed inset-x-4 bottom-4 z-40 flex max-h-[min(34rem,calc(100dvh-6rem))] flex-col rounded-lg border border-border bg-card shadow-float sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
    >
      <div className="flex items-start gap-2 border-b border-border px-5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold tracking-[0.12em] text-muted-foreground uppercase">
            Guided demo · {ROLE_LABEL[role]}
          </p>
          <p className="mt-0.5 font-heading text-lg font-medium text-ink">
            {done} of {total} steps done
          </p>
        </div>
        <button
          type="button"
          onClick={() => guide.setCollapsed(true)}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label="Minimize guide"
        >
          <ChevronDownIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => guide.close()}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          aria-label="Close guide"
        >
          <XIcon className="size-5" />
        </button>
      </div>

      <div
        className="mx-5 mt-3 h-2 overflow-hidden rounded-full bg-primary-tint"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Steps done"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
      </div>

      <ol className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {steps.map((step, i) => {
          const isDone = doneFlags[i];
          const isCurrent = step.id === current?.id;
          return (
            <li key={step.id} className={cn("rounded-md px-2 py-2", isCurrent && "bg-sun-tint")}>
              <div className="flex items-start gap-2.5">
                {isDone ? (
                  <CircleCheckIcon className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={2} aria-label="Done" />
                ) : (
                  <CircleIcon
                    className={cn("mt-0.5 size-5 shrink-0", isCurrent ? "text-primary" : "text-muted-foreground")}
                    strokeWidth={1.75}
                    aria-label={isCurrent ? "Current step" : "Not done yet"}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-bold", isDone && !isCurrent ? "text-muted-foreground" : "text-ink")}>
                    <span className="tabular-nums">{String(step.number).padStart(2, "0")}</span> · {step.title}
                  </p>
                  {isCurrent && (
                    <>
                      <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {!isOnStepPage(pathname, step.href) && (
                          <Link href={step.href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                            Go there
                            <ArrowRightIcon data-icon="inline-end" />
                          </Link>
                        )}
                        {step.autoplay && (
                          <Button size="sm" onClick={doItForMe}>
                            <WandSparklesIcon data-icon="inline-start" />
                            Do it for me
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {finished && (
        <div className="border-t border-border px-5 py-4">
          <p className="text-sm font-bold text-ink">
            That&apos;s the whole {ROLE_LABEL[role].toLowerCase()} side. See the same booking from the other side next.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={switchRole}>
              <RepeatIcon data-icon="inline-start" />
              Try the {ROLE_LABEL[otherRole(role)].toLowerCase()} side
            </Button>
            <Button size="sm" variant="ghost" onClick={startOver}>
              <RotateCcwIcon data-icon="inline-start" />
              Start over
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
}
