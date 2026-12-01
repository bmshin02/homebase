"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { InfoIcon, ListChecksIcon, RepeatIcon, RotateCcwIcon } from "lucide-react";
import { useDemo, type Role } from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { guide, useGuide } from "@/components/demo/guide-store";
import { ROLE_LABEL, otherRole, portalHome } from "@/components/demo/progress";

/**
 * Shown at the top of every portal page while the portals run on demo data.
 * Switch role keeps the same booking (both portals read one demo state);
 * Reset restores the sample data and starts this role's guide from step 01.
 * Also keeps the demo engine's role in sync with the portal being viewed.
 */
export function DemoBanner({ role }: { role: Role }) {
  const router = useRouter();
  const open = useGuide();
  const { state, actions, selectors } = useDemo();
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    if (state.role !== role) actions.setRole(role);
  }, [state.role, role, actions]);

  // An open guide follows the portal being viewed.
  useEffect(() => {
    if (open && open.role !== role) guide.follow(role);
  }, [open, role]);

  const other = otherRole(role);

  const switchRole = () => {
    actions.setRole(other);
    if (open) guide.open(other);
    router.push(portalHome(other));
  };

  const reset = () => {
    actions.reset();
    actions.setRole(role);
    guide.open(role);
    setConfirmingReset(false);
    router.push(selectors.steps(role)[0]?.href ?? portalHome(role));
  };

  return (
    <div
      role="note"
      className="mb-6 flex flex-col gap-3 rounded-md bg-primary-tint px-4 py-3 text-sm text-primary-pressed lg:flex-row lg:items-center"
    >
      <div className="flex flex-1 items-start gap-2.5">
        <InfoIcon className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <p>
          {confirmingReset ? (
            <span className="font-extrabold">Start over with fresh sample data?</span>
          ) : (
            <>
              <span className="font-extrabold">Demo mode, sample data.</span> Nothing here is a real booking or
              payment.
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {confirmingReset ? (
          <>
            <Button size="xs" variant="outline" onClick={reset}>
              Yes, reset
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setConfirmingReset(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            {!open && (
              <Button size="xs" variant="ghost" onClick={() => guide.open(role)}>
                <ListChecksIcon data-icon="inline-start" />
                Guided steps
              </Button>
            )}
            <Button size="xs" variant="ghost" onClick={switchRole}>
              <RepeatIcon data-icon="inline-start" />
              Switch to {ROLE_LABEL[other].toLowerCase()}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setConfirmingReset(true)}>
              <RotateCcwIcon data-icon="inline-start" />
              Reset
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
