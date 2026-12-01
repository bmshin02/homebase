import { InfoIcon } from "lucide-react";

/** Shown at the top of every portal page while the portals run on demo data. */
export function DemoBanner() {
  return (
    <div
      role="note"
      className="mb-6 flex items-start gap-2.5 rounded-md bg-primary-tint px-4 py-3 text-sm text-primary-pressed"
    >
      <InfoIcon className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      <p>
        <span className="font-extrabold">Demo mode, sample data.</span> Nothing here is a real
        booking or payment.
      </p>
    </div>
  );
}
