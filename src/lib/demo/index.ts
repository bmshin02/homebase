/**
 * Public entry for the demo engine. Track A imports from "@/lib/demo" only.
 */
export * from "./types";
export { DemoProvider, useDemo } from "./store";
export { formatCents } from "./engine/money";
export { estimateSpace, sizeCategoryLabel } from "./engine/calculator";
export { estimateHostEarnings } from "./engine/pricing";
export { formatCountdown, formatDemoDate, isOverdue } from "./engine/time";
export { EVIDENCE_PHOTOS, barcodeFor, boxKindLabel, boxLabelText, parseBarcode, scanError, scanProgress } from "./engine/boxes";
export { MOVING_OPTIONS, COMMISSION_RATE, PAYOUT_SPLIT, DEMO_ACCOUNTS, DISPUTE_WINDOW_HOURS } from "./config";
export { findDemoAccount } from "./engine/accounts";
export { canSimulateIssue, openIncidents } from "./engine/incidents";
export { DEMO_LISTING_ID } from "./demoScript";
