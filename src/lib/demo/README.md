# Demo engine (`@/lib/demo`)

The demo runs entirely in the browser on sample data: no login, database or real payment. Both roles share one simulated booking, so switching between student and homeowner never loses state. Plan: `plan.md` §5.5 and §8.

## For screens (Track A)

```tsx
"use client";
import { useDemo, formatCents } from "@/lib/demo";

const { state, actions, selectors } = useDemo();
const overview = selectors.studentOverview();
actions.acceptRequest(booking.id);
```

- Mount `<DemoProvider>` once, high in the tree (issue #23). Components that call `useDemo()` are client components.
- Read data only through `state` and `selectors`; change it only through `actions`. Don't import from `engine/` directly.
- Money is integer cents: always display with `formatCents`. Dates are ISO strings; "now" is `state.now`, never `Date.now()`.
- Actions apply immediately, so you can chain them in one handler: `const id = actions.requestBooking(listingId); actions.acceptRequest(id);`.
- State is saved to `localStorage` (key `homebase-demo`) on every change and restored when the provider mounts. The first render always uses the sample state, so server and client match. If storage is unavailable the demo still works, it just isn't saved. Saved state from an older `DEMO_STATE_VERSION` is discarded.
- Actions that don't apply (unknown id, a step the booking isn't ready for) do nothing.
- `steps(role)` and `currentStep(role)` come from `demoScript.ts` (#13).

### State (`DemoState`)

| Field | What it is |
|---|---|
| `role` | Which portal the visitor is in (`student` / `homeowner`) |
| `now` | Simulated clock; moves with `advanceTo` |
| `campus`, `student`, `homeowner`, `people` | Fictional campus and personas |
| `listings`, `movingOptions` | Storage spaces and moving methods |
| `needs` | Current search/calculator input (homepage bar, Find Storage) |
| `bookings`, `activeBookingId` | All bookings; the demo story booking once requested |
| `incidents`, `messages`, `notifications`, `offers` | Issues, chat, alerts, sponsored offers |

### Actions

| Action | Use |
|---|---|
| `setRole(role)` | Switch portal; booking data is unchanged |
| `setNeeds(patch)` | Update boxes, items, dates, moving method, filters |
| `requestBooking(listingId)` → id | Student requests a listing; becomes the active booking |
| `acceptRequest(id)` / `declineRequest(id)` | Host responds |
| `signContract(id, name, role?)` | Records a separate typed signature for the specified role (student by default). Both signatures are required before payment. |
| `pay(id)` | Simulated payment; creates barcoded boxes and holds the money |
| `scanBox(boxId, stage)` / `addEvidence(boxId, photo)` | Inventory scans and photos |
| `submitCheckIn(id)` | Midpoint check-in; releases the 40% |
| `scheduleRetrieval(id, at)` / `completeRetrieval(id)` | Retrieval; starts the dispute window |
| `advanceTo(milestone)` | Jump the clock to acceptance, signing, move_in, midpoint, retrieval or final_payout on the active booking, doing any steps it skipped (see below) |
| `simulateIssue(type, bookingId?)` / `resolveIssue(id, text)` | Missing box, overdue check-in, cancellation (default: the active booking). An open issue holds the final 60% |
| `cancelBooking(id, reason)` | Cancel as the current role; applies the refund policy (see "Issues and refunds") |
| `upsertListing(draft)` → id / `setListingActive(id, on)` | Host's My Spaces (demo host's listings only) |
| `sendMessage(threadId, body)` / `markNotificationsRead(role)` | Messages and notifications |
| `reset()` | Back to the original sample state |

### `advanceTo`

Runs each milestone up to the one you pick, in order. Each moves the clock forward to its own time (never backward) and does only the steps the booking hasn't reached, so jumping from a new request straight to `final_payout` gives a complete, valid booking. It stops on a declined or cancelled booking.

| Milestone | Clock | Steps |
|---|---|---|
| `acceptance` | request + 1 hour | accept |
| `signing` | (unchanged) | sign as the demo student |
| `move_in` | start date, 17:00 UTC | pay (creates boxes and held payouts), move in |
| `midpoint` | booking midpoint | check-in, release 40% |
| `retrieval` | scheduled retrieval, or end date 17:00 UTC | schedule retrieval if needed, retrieve |
| `final_payout` | dispute window end | close the window, release 60% unless an issue is open |

Every booking step notifies the other role (request, accept, decline, sign, pay, move-in, check-in, retrieval, dispute window closed, cancel), and each payout release notifies both ("40% payout released: $110.52 for HB-102"). Each notification links to a portal tab. Copy lives in `engine/notifications.ts`.

`sendMessage` adds one canned reply at the same `at`: support answers every message in the role's own support thread (picked by keyword: refund/cancel, box/missing, payout/payment, access/drop-off, otherwise a general reply), and in a booking thread the other party answers once per thread. Replies have ids ending in `-auto`. Copy lives in `engine/support.ts`.

Other bookings follow the clock too (#25, `engine/time.ts`): whenever it moves forward, every booking except the active one takes the steps whose time has passed, at their scheduled times (check-in at the midpoint + 40%, retrieval at `retrievalAt`, dispute window close + 60% unless an issue is open). Requested, accepted, signed and paid bookings wait for a person. A missed host response or midpoint check-in adds one "… overdue: HB-1xx" notification to the host.

Countdown helpers for deadlines: `formatCountdown(now, dueAt)` ("Due in 32 hours", "Due in 3 days", "Overdue by 2 hours"), `isOverdue(now, dueAt)`, `formatDemoDate(at, { withYear })` ("Jun 15", "Jun 15, 2027").

### Selectors

| Selector | Returns |
|---|---|
| `matches()` | HomeRobo results for `state.needs`, best first, with total price and reason |
| `listingById(id)`, `bookingById(id)`, `activeBooking()` | Lookups |
| `studentOverview()` | The demo student's active bookings (accepted through retrieved), stored boxes, % of the active booking elapsed, and next actions with links into `/student/...` |
| `homeownerOverview()` | The demo host's earnings (total / paid / pending), active bookings (paid through retrieved), occupancy of active listings, pending requests, and tasks with links into `/homeowner/...` |
| `upcomingDeadlines(role?)` | Deadlines from the same rules that are still ahead of `state.now`, soonest first |
| `unreadNotifications(role)` | Unread notifications for a role, newest first |
| `milestones()` | The active booking's timeline (acceptance → final payout) with times and reached flags, for the control bar and countdowns |
| `offers(placement)` | Sponsored offers for `student_overview` or `booking_confirmation`; always label them "Sponsored" |
| `threads(role)`, `messages(threadId)` | Message threads a role can see (support + its bookings), and a thread's messages oldest first. Use `senderId` to show who wrote each one |
| `steps(role)`, `currentStep(role)` | Guided demo steps (#13) |

Display helpers: `formatCents`, `sizeCategoryLabel`, `boxLabelText`, `boxKindLabel`, `parseBarcode`, `scanProgress` (see "Boxes" below).

## For the engine (Track B)

| File | Issue | What |
|---|---|---|
| `types.ts` | #5 | The contract. Changes need a Track A review |
| `config.ts` | #4 | Commission, payout split, deadlines, moving prices, box sizes |
| `engine/dates.ts`, `engine/money.ts` | #5 | Date and money helpers |
| `seed.ts` | #6 | Fictional sample world |
| `engine/pricing.ts` | #7 | Booking price breakdown, host earnings estimate |
| `engine/calculator.ts` | #8 | Space estimate from boxes and items |
| `engine/matching.ts` | #9 | Filter, rank and explain listings |
| `engine/booking.ts` | #10 | Booking state machine and boxes |
| `engine/payouts.ts` | #11 | 40/60 held payouts and host earnings |
| `engine/boxes.ts` | #27 | Barcodes, labels, scan rules and photo evidence |
| `reducer.ts`, `selectors.ts`, `store.tsx` | #12 | Compose the engine into the shared store; saved to `localStorage` |
| `demoScript.ts` | #13 | Guided Student/Host 01–06 steps |
| `engine/notifications.ts`, `engine/support.ts` | #28 | Notification copy per booking event and payout; canned support and booking-thread replies |

Engine functions are pure (no `Date.now()`, no mutation) and tested with Vitest next to the file (`*.test.ts`). Run `npm test`.

## Routes the engine links to

Guided steps and dashboard to-dos link into the portal tabs in `src/components/portal/nav.ts`: `/student`, `/student/find-storage`, `/student/bookings`, `/student/boxes`, `/student/moving`, `/student/payments`, `/homeowner`, `/homeowner/bookings` (requests & bookings), `/homeowner/inventory` (inventory & check-ins), `/homeowner/earnings`, and `/host` (Become a Host calculator). If a tab moves, update the hrefs in `demoScript.ts`, `selectors.ts` and `reducer.ts`.

## Custom boxes

`needs.customBoxes` holds boxes the student measured (`{ label?, lengthIn, widthIn, heightIn, count }`); the calculator adds their volume to the presets.

## Boxes, barcodes and evidence (#27)

`pay` creates one `Box` per preset box, large item and custom box, in that order. Custom boxes get size `"custom"` and their `label` (default "Custom box"). Ids are `<booking>-01`, `-02`, …

- **Barcode payload:** `box.barcode` is `HB1:<box id>`, e.g. `HB1:HB-102-03` (`HB1` = HomeBase label format v1). Only uppercase letters, digits, `-` and `:`, so it fits Code128 and QR alphanumeric mode. Screens render it with any client-side generator; `parseBarcode(payload)` turns a scanned payload back into a box id.
- **Label text:** `boxLabelText(box)` → "HB-102-03 · Medium box"; `boxKindLabel(box)` → "Medium box", "Mini fridge", "Guitar case".
- **Scans** (`scanBox(boxId, stage)`), rules in `engine/boxes.ts`:

  | Stage | Booking must be | Box | Photo |
  |---|---|---|---|
  | `move_in` | `paid` | `packed` → `stored` | sample move-in photo |
  | `midpoint` | `moved_in` or `midpoint_checked` | `stored` (unchanged) | sample midpoint photo |
  | `return` | `midpoint_checked` or `retrieved` | `stored` → `returned` | none |

  Any other scan does nothing. Each scan adds `{ at, status, stage }` to `box.history` and a `box_scanned` timeline event. Scanning the last box of a paid booking in moves the booking in.
- **Progress:** `scanProgress(booking, stage)` → `{ scanned, total }` (boxes with at least one scan at that stage).
- **Evidence:** `addEvidence(boxId, photo)` appends to `box.photos` and adds an `evidence_added` event. Move-in (by scan or `advanceTo`) gives every box a sample photo from `/demo/evidence/`, and the midpoint check-in adds one to each stored box not yet scanned at the midpoint.

## Issues and refunds (#26)

Rules live in `engine/incidents.ts` (issues) and `engine/payouts.ts` (`settleCancellation`); policy settings are in `config.ts`. At most one open incident of each type per booking; `simulateIssue` does nothing when the booking isn't at a stage where that issue makes sense.

| Issue | Can open when | While open | `resolveIssue` |
|---|---|---|---|
| `missing_box` | Boxes are stored or returned and the final payout isn't out | One box is `missing`; the 60% stays held | Box goes back (`returned` after retrieval); the 60% is released if the dispute window has closed |
| `overdue_checkin` | `moved_in` (or `midpoint_checked`, recorded as a late check-in) | The 40% (and the 60%) stay held | Does the check-in if still `moved_in`, releases the 40% |
| `cancellation` | Any stage before retrieval | The host cancels (`cancelledBy: "homeowner"`) and the refund applies at once | Closes it |

Refund policy (`booking.refund = { amount, at, reason }`, where `reason` explains the amount):

- **Before payment** (requested, accepted, signed): nothing was charged; no refund.
- **Paid, before move-in:** full refund, HomeBase fee included. Both payouts `cancelled`.
- **In storage, before the midpoint check-in:** the host is paid for the days used (storage price × days used / days booked), capped at 40% of their payout, released at once as the midpoint payout. The final payout is `cancelled`.
- **After the midpoint check-in:** the host keeps the 40% already released (no clawback). The final payout is `cancelled`.
- After move-in, HomeBase keeps its fee on the days used, and a drop-off already made by partner movers is spent. Everything else goes back to the student: unused storage, its fee, the return trip, and any of the host's share above the cap. `refund + host + HomeBase = total`.
- Stored boxes are marked `returned` (the student collects them). Host earnings count what the host kept from cancelled bookings and never count cancelled payouts.
