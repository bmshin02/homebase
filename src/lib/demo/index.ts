/**
 * Public entry for the demo engine. Track A imports from "@/lib/demo" only.
 */
export * from "./types";
export { DemoProvider, useDemo } from "./store";
export { formatCents } from "./engine/money";
export { estimateSpace, sizeCategoryLabel } from "./engine/calculator";
export { estimateHostEarnings } from "./engine/pricing";
export { formatCountdown, formatDemoDate, isOverdue } from "./engine/time";
export { boxKindLabel, boxLabelText, parseBarcode, scanProgress } from "./engine/boxes";
export { MOVING_OPTIONS, COMMISSION_RATE, PAYOUT_SPLIT } from "./config";
