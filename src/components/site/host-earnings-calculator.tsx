"use client";

import { useState, type ChangeEvent } from "react";
import { estimateHostEarnings, formatCents, HOMEOWNER_FEE_RATE, PAYOUT_SPLIT } from "@/lib/demo";

const inputClass =
  "mt-1 min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base text-ink focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const fields = [
  { id: "capacity", label: "Available box capacity", min: 1, step: 1 },
  { id: "rate", label: "Monthly rate per box ($)", min: 0, step: 0.01 },
  { id: "months", label: "Months booked", min: 0.01, step: "any" },
] as const;

const initialValues = { capacity: 20, rate: 4.5, months: 3 };

function readNumber(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  return input.validity.valid && Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;
}

export function HostEarningsCalculator() {
  const [values, setValues] =
    useState<Record<keyof typeof initialValues, number | null>>(initialValues);
  const { capacity, rate, months } = values;
  const earnings =
    capacity === null || rate === null || months === null
      ? null
      : estimateHostEarnings({
          capacityBoxes: capacity,
          ratePerBoxPerMonth: Math.round(rate * 100),
          months,
        });
  const amount = earnings !== null && Number.isSafeInteger(earnings) ? earnings : null;
  const midpoint = amount === null ? null : Math.round(amount * PAYOUT_SPLIT.midpoint);

  return (
    <div className="mt-8 grid gap-6 rounded-3xl border border-border bg-card p-5 shadow-float sm:p-8 lg:grid-cols-[1.2fr_1fr]">
      <fieldset className="min-w-0">
        <legend className="mb-4 text-lg font-extrabold">Your storage space</legend>
        <div className="grid items-end gap-4 sm:grid-cols-3">
          {fields.map(({ id, label, min, step }) => (
            <label key={id} htmlFor={`host-${id}`} className="text-sm font-bold">
              {label}
              <input
                id={`host-${id}`}
                type="number"
                min={min}
                step={step}
                defaultValue={initialValues[id]}
                required
                aria-invalid={values[id] === null || undefined}
                onChange={(event) => {
                  const value = readNumber(event);
                  setValues((current) => ({ ...current, [id]: value }));
                }}
                className={inputClass}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="rounded-2xl bg-primary-tint p-5">
        <h3 className="text-xl font-semibold">Estimated take-home earnings</h3>
        <p className="text-sm">After the {HOMEOWNER_FEE_RATE * 100}% homeowner fee.</p>
        <output
          htmlFor="host-capacity host-rate host-months"
          className="mt-1 block font-heading text-4xl font-semibold text-primary"
        >
          {amount === null ? (
            <span className="font-sans text-sm">Enter valid values to see an estimate.</span>
          ) : (
            formatCents(amount)
          )}
        </output>
        {amount !== null && midpoint !== null && (
          <ul className="mt-4 space-y-2 text-sm text-ink">
            <li>
              <strong>{formatCents(midpoint)}</strong> ({PAYOUT_SPLIT.midpoint * 100}%) after the
              midpoint check-in
            </li>
            <li>
              <strong>{formatCents(amount - midpoint)}</strong> ({PAYOUT_SPLIT.final * 100}%) after
              retrieval and the dispute window
            </li>
          </ul>
        )}
      </div>
    </div>
  );
}
