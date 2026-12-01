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
- Until #12 lands, the store is a stub: `setRole`, `setNeeds` and `reset` work, other actions do nothing, and overview selectors return zeros.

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
| `advanceTo(milestone)` | Jump the clock to acceptance, signing, move_in, midpoint, retrieval or final_payout |
| `simulateIssue(type)` / `resolveIssue(id, text)` | Missing box, overdue check-in, cancellation |
| `upsertListing(draft)` / `setListingActive(id, on)` | Host's My Spaces |
| `sendMessage(threadId, body)` / `markNotificationsRead(role)` | Messages and notifications |
| `reset()` | Back to the original sample state |

### Selectors

`matches()` (HomeRobo results with total price and reason), `listingById`, `bookingById`, `activeBooking`, `studentOverview()`, `homeownerOverview()`, `upcomingDeadlines(role?)`, `unreadNotifications(role)`, `steps(role)`, `currentStep(role)`.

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
| `reducer.ts`, `store.tsx` | #12 | Compose the engine into the shared store |
| `demoScript.ts` | #13 | Guided Student/Host 01–06 steps |

Engine functions are pure (no `Date.now()`, no mutation) and tested with Vitest next to the file (`*.test.ts`). Run `npm test`.
