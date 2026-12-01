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
| `signContract(id, name)` | Typed-name signature |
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

Key steps notify the other role (new request, accepted, signed, paid, moved in, midpoint report, payouts, issues).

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

Display helpers: `formatCents`, `sizeCategoryLabel`.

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
| `reducer.ts`, `selectors.ts`, `store.tsx` | #12 | Compose the engine into the shared store; saved to `localStorage` |
| `demoScript.ts` | #13 | Guided Student/Host 01–06 steps |

Engine functions are pure (no `Date.now()`, no mutation) and tested with Vitest next to the file (`*.test.ts`). Run `npm test`.

## Routes the engine links to

Guided steps and dashboard to-dos link into the portal tabs in `src/components/portal/nav.ts`: `/student`, `/student/find-storage`, `/student/bookings`, `/student/boxes`, `/student/moving`, `/student/payments`, `/homeowner`, `/homeowner/bookings` (requests & bookings), `/homeowner/inventory` (inventory & check-ins), `/homeowner/earnings`, and `/host` (Become a Host calculator). If a tab moves, update the hrefs in `demoScript.ts`, `selectors.ts` and `reducer.ts`.

## Custom boxes

`needs.customBoxes` holds boxes the student measured (`{ label?, lengthIn, widthIn, heightIn, count }`); the calculator adds their volume to the presets.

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
