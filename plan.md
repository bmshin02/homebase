# HomeBase — Project Plan

> **HomeBase — Store smarter. Travel lighter.**
> A peer-to-peer marketplace that connects college students who need temporary storage with local homeowners who have unused space. Think Airbnb, but for storage.

---

## 1. Pitch

> Every summer, thousands of college students, both domestic and international, face the same problem: **where do we leave our belongings?**
>
> Traditional storage facilities are expensive, often far away, and inconvenient. Students shouldn't have to deal with these unnecessary financial and logistical burdens on top of their academic responsibilities.
>
> That's why we created **HomeBase**, a platform that connects students looking for affordable storage with local homeowners who have extra space and want to earn additional income.
>
> **Think of it as Airbnb, but for storage!** Through our peer-to-peer marketplace, students can find nearby storage options and pay only for the time they need.
>
> With HomeBase, you no longer have to worry about spending hundreds of dollars on summer storage. Whether you're traveling to Hawaii, heading home, or starting an internship, we've got your belongings covered.

> Imagine finishing your last final exam, packing your dorm room, and realizing you have nowhere to leave your belongings for the summer. Taking everything home may be impractical, and renting a storage unit adds another expense and another trip during an already stressful move.
>
> We chose this problem because students should be able to focus on finishing the semester and planning their next steps without scrambling to find a place for their things.

---

## 2. Problem

- At the end of each spring semester, students have to move out of dorms with nowhere nearby to keep their things.
- Shipping or carrying everything home is impractical, especially for international and out-of-state students.
- Storage units are expensive, often far from campus, and mean one more trip during an already stressful move-out.

## 3. Solution

A two-sided marketplace:

- **Students (renters)** search nearby listings, compare them, book storage for exactly the dates they need, and pay online.
- **Homeowners (hosts)** list unused space (garage, basement, spare room, closet), set a price and available dates, and earn income from space they already have.
- **HomeBase** holds the student's payment, releases it to the host in two parts (40% at the midpoint check-in, 60% after retrieval), and earns a commission on each booking plus revenue from labeled sponsored offers.

**Trust and safety:** identity verification, signed storage contracts, barcoded box inventory with photo evidence, midpoint check-ins, and a dispute window before the final payout.

**Launch strategy:** start with one campus, recruit hosts near it, then expand.

## 4. Target Market

- **Primary customer:** international and out-of-state college students who leave campus over the summer and need somewhere nearby to keep their belongings.
- **Secondary:** any student who is traveling, interning elsewhere, or between housing leases.
- **Supply side:** local homeowners and renters near campus with spare garage, basement, attic, or room space who want extra income.

---

## 5. Website Blueprint

The source for this section is the team's *Website and Demo Blueprint* (`docs/blueprint/Homebase_Website_Blueprint.pdf`). It sets the screens, the demo and the build priorities. Where it and `DESIGN.md` differ, **`DESIGN.md` wins on visuals**: the blueprint's forest-green wireframes show layout only, and we keep HomeBase Blue + yellow.

### 5.1 One website, three experiences

| Area | What it holds |
|---|---|
| **Public homepage** | Value proposition, benefits, how it works, trust and safety, sign in |
| **Find Storage** | Space calculator, map, filters, HomeRobo matching, listings and booking |
| **Become a Host** | Benefits, earnings calculator, requirements and registration |
| **Student portal** | Bookings, boxes, moving, payments, messages and support |
| **Homeowner portal** | Spaces, requests, inventory, check-ins, earnings and calendar |
| **Try Demo** | Student and homeowner sandbox; sample data, no real account or payment |

**HomeRobo** is the product name for our matching assistant (the calculator, the ranked matches and the "why this matches" reasons).

### 5.2 Public site

- **Nav:** Find Storage · Become a Host · How It Works · Trust & Safety · Try Demo · Sign In.
- **Homepage:** hero ("Your belongings. A place to call home." / "Affordable local storage matched to your needs by HomeRobo.") with *Find storage* and *Become a host* buttons; a **Find your space** bar (near campus, storage dates, number of boxes, moving method → *Find my storage*); three steps (tell us your needs → get matched → store securely); a *Try interactive demo, no account or payment required* strip; footer links (About, Help Center, Trust & Safety, Privacy, Terms).
- **Find Storage** (`/find-storage`): filter row (near campus, price, distance, dates, capacity, moving); HomeRobo recommendations banner; map with price pins beside listing cards. Each card shows the **total price** and a plain reason for the match ("1.2 miles from campus. Ground floor, enclosed storage. Matches capacity requirements.").
- **Listing detail + booking:** photos, details, host, reviews, price breakdown, moving option → request → host acceptance → separate homeowner and student signatures → simulated payment.
- **Become a Host** (`/host`, exists): add an earnings calculator, requirements and a registration call to action.
- **Trust & Safety** (`/trust-safety`): verification, contracts, inventory tracking, the 40/60 payout hold and how disputes work.

### 5.3 Portals

Both portals share one shell: top bar (logo, Notifications, Profile) and a role sidebar. Use actionable deadlines, notifications and clear status labels throughout.

| Student tab | Contents | Homeowner tab | Contents |
|---|---|---|---|
| Overview | Active bookings, deadlines, progress | Overview | Earnings, capacity, tasks |
| Find Storage | Calculator, map, filters | My Spaces | Add, edit, pause listings |
| My Bookings | Requests, contracts, history | Booking Requests / Bookings | Accept, decline, contracts |
| My Boxes | Barcode IDs, photos, status | Inventory / Check-ins | Scan, document, submit evidence |
| Moving | Methods, appointments, costs | Calendar | Availability and handovers |
| Payments | Receipts, refunds, breakdown | Earnings | 40/60 payouts and history |
| Messages | Host and support chat | Messages | Student communications |
| Help & Settings | Disputes, profile, verification | Help & Settings | Incidents, identity, payout details |

- **Student overview** answers: where are my belongings, what is due next, when can I get them back? Stat cards (1 active booking · 6 stored boxes · 50% elapsed), active booking (dates, contract, inventory), upcoming actions, my boxes, a clearly labeled sponsored partner.
- **Homeowner overview** answers: how much am I earning, how much space is free, what is due? Stat cards (net earnings, paid and pending amounts, bookings, occupancy), new request with a response deadline and accept/decline, required check-in with a countdown, inventory, earnings milestones.

### 5.4 Money: the 40/60 payout

The student pays up front. HomeBase holds the payment and releases it to the host in two parts:

1. **40%** after the midpoint check-in is submitted and approved.
2. **60%** after retrieval, once the dispute window closes with no open issue.

HomeBase earns split platform fees on storage plus advertising revenue from clearly labeled sponsored partners. The student pays an itemized 8% Protection & Service Fee and the homeowner pays 6% from storage earnings, for 14% combined. Fees support payment processing, AI matching, verification, check-ins, protection services, and platform operations.

### 5.5 Try Demo (sandbox)

A two-to-three-minute guided experience with sample data and no real payment. Both roles act on **one shared simulated booking**, so switching roles never loses state.

**Demo accounts** ([#75](https://github.com/bmshin02/homebase/issues/75)): Sign In opens `/sign-in`, where visitors sign in as Alex (student, `alex@homebase.demo`) or Maria (homeowner, `maria@homebase.demo`), password `homebase`, by form or one click. Credentials are checked in the browser against `DEMO_ACCOUNTS` in `src/lib/demo/config.ts`; nothing is sent anywhere. Starting Try Demo signs in as that side. The portal top bar has an account menu (switch account, sign out); once signed in, the header's Sign In becomes My portal.

| Step | Student | Homeowner |
|---|---|---|
| 01 | Set number and size of boxes, dates and duration | Set available capacity and sample rate; see estimated earnings |
| 02 | Review HomeRobo matches, total prices and moving options | Publish a sample listing and review the student's request |
| 03 | Request booking, simulate acceptance, sign and pay | Accept the request and finalize the sample contract |
| 04 | View generated box labels and move-in evidence | Simulate barcode scans and photo documentation |
| 05 | Advance to midpoint, review check-in, see the 40% payout | Submit midpoint check-in; see the 40% payout |
| 06 | Simulate retrieval, clear the dispute window, see the final 60% | Return boxes, clear final verification, receive 60% and relist |

**Demo controls:** switch role · advance time (acceptance, signing, move-in, midpoint, retrieval, final payout) · reset to the original sample state · simulate an issue (missing box, overdue check-in, cancellation) and its resolution · visible status (countdowns, booking state, 40/60 milestones, labeled sponsored offers). Sample data is fictional: properties, prices, reviews, labels and photos, with no personal information. The sandbox stays clearly separated from live data and payment systems.

### 5.6 Internal operations dashboard (admin)

Not part of the public demo. Overview & analytics (bookings, users, revenue, occupancy, conversion, satisfaction) · users & listings (verification, property review, pricing) · transactions & payouts (booking state, payments, deadlines, compensation) · check-ins & disputes (evidence review, overdue actions, incidents) · advertising (sponsors, campaign dates, approvals, placements) · HomeRobo & settings (matching rules, pricing, commission, deadlines).

### 5.7 Demo Day run of show (3:00)

| Time | Action |
|---|---|
| 0:00–0:20 | Introduce the problem and the homepage |
| 0:20–0:50 | Enter student storage requirements |
| 0:50–1:10 | Show HomeRobo matching and pricing |
| 1:10–1:30 | Simulate booking, contract and payment |
| 1:30–1:50 | Switch to the homeowner dashboard |
| 1:50–2:10 | Show barcode and inventory tracking |
| 2:10–2:30 | Advance time and release the 40% payout |
| 2:30–2:50 | Complete retrieval and release the remaining 60% |
| 2:50–3:00 | Explain commission and advertising revenue |

The audience can explore the sandbox on their own afterward.

---

## 6. How HomeBase Uses AI (HomeRobo)

1. **Space calculator (P1, rule-based).** Number and size of boxes plus large items → cubic feet, a size category and a capacity requirement. Deterministic, so the demo never depends on an API call.
2. **Matching and reasons (P1, rule-based).** Listings that fit the capacity, dates and moving needs, ranked by fit, total price and distance, each with a short reason.
3. **AI estimator (P2).** The student types a free-text list ("2 suitcases, mini fridge, 6 boxes, bike"); Claude returns a fixed JSON estimate that feeds the calculator. Called only from a server route with `claude-sonnet-5-5`; falls back to the rule-based calculator when no API key is set.
4. **(Later)** Host listing assistant and a support/FAQ assistant.

---

## 7. Tech Stack

| Layer | Choice | When |
|---|---|---|
| Framework | Next.js 16 (App Router) + TypeScript | Now |
| Styling | Tailwind CSS v4 + shadcn/ui, tokens from `DESIGN.md` | Now |
| Demo state | React context + reducer in `src/lib/demo/`, saved to `localStorage` | P1 |
| Tests | Vitest for the demo engine (pricing, matching, booking state, payouts) | P1 |
| Maps | Static illustrative map (P1) → Leaflet + OpenStreetMap (P2) | P1/P2 |
| AI | Claude API from server routes | P2 |
| Auth + DB + files | Supabase (Postgres, Auth, Storage) | P3 |
| Payments | Stripe Connect test mode (held payment, 40/60 transfers) | P3 |
| Hosting | Vercel | Now |

## 8. Data Model and Demo Engine

Priorities 1 and 2 run entirely on a client-side **demo engine** in `src/lib/demo/`, so the demo needs no login, database or payment provider. The same types become the Supabase schema in P3.

- `types.ts`: the contract between the two tracks (see §10). Core types:
  - **Campus**: name, lat/lng (demo: UC Irvine).
  - **Listing**: id, hostId, title, spaceType (closet/room/garage/basement), description, photos, approximate lat/lng, distanceMiles, pricePerMonth, capacityBoxes, capacityCuFt, features (indoor, climate-controlled, ground floor, enclosed), movingAvailable, availableFrom/To, rating, reviews, isActive.
  - **StorageNeeds**: boxes (count + size), large items, start/end dates, moving method.
  - **Booking**: id (e.g. `HB-102`), listingId, studentId, dates, needs, status, price breakdown (storage, moving, commission, total), contract signed at, timeline events, payouts.
  - **BookingStatus**: `requested → accepted → signed → paid → moved_in → midpoint_checked → retrieved → completed`, plus `declined` and `cancelled`.
  - **Box**: id/barcode label (e.g. `HB-102-03`), size, photos, status (packed, stored, missing, returned), history.
  - **Payout**: milestone (`midpoint` 40% / `final` 60%), amount, status (held, released).
  - **Incident**: type (missing box, overdue check-in, cancellation), status, resolution.
  - **Message**, **Notification**, **SponsoredOffer**, **MovingOption**.
- `seed.ts`: fictional sample data (≈12 listings around campus, two hosts, one student, reviews, moving options, sponsored offers).
- `engine/`: pure functions with Vitest tests: `pricing`, `calculator`, `matching`, `booking` (state machine + demo clock), `payouts`, `incidents`, `demoScript`.
- `store.tsx`: `<DemoProvider>` and `useDemo()` → `{ state, actions, selectors }`. Actions: `setRole`, `setNeeds`, `requestBooking`, `acceptRequest`, `declineRequest`, `signContract`, `pay`, `scanBox`, `addEvidence`, `submitCheckIn`, `scheduleRetrieval`, `completeRetrieval`, `advanceTo(milestone)`, `simulateIssue`, `resolveIssue`, `reset`. Selectors give each dashboard its numbers (student: active bookings, stored boxes, % elapsed, next actions; homeowner: earnings paid/pending, bookings, occupancy %, tasks).

## 9. Open Items / Decisions Needed

The provisional defaults in [issue #4](https://github.com/bmshin02/homebase/issues/4) match the demo engine and seed data. Team confirmation is pending.

| Decision | Provisional demo default |
|---|---|
| Demo campus | UC Irvine |
| Storage pricing | Monthly rate, prorated by day using a 30-day billing month |
| Split platform fees | 8% Student Protection & Service Fee at checkout and 6% deducted from homeowner storage earnings, for 14% combined. Moving charges are excluded. |
| Moving prices | Self drop-off $0, host pickup $35, partner movers $60, all one way |
| Host payout | 40% after midpoint check-in and 60% after retrieval, subject to the dispute window |
| Dispute window | 48 hours after retrieval |
| Host response window | 18 hours |
| Check-in deadline | 48 hours after the midpoint date |
| Homepage headline | Proposed blueprint copy: “Your belongings. A place to call home.” The team still needs to choose between this and the current headline. |
| Liability and banned items | Use the draft FAQ copy for the demo. Confirm launch terms in issue #49. |

- **Demo vs. real:** confirm the website is a working prototype with seeded data and test payments, not a live business.

### Pre-launch research ([issue #49](https://github.com/bmshin02/homebase/issues/49))

- **Storage agreement.** Keep the FAQ and agreement draft-only for the demo. For launch, identify the contracting parties and who has custody of the belongings. Draft terms for damage and loss, prohibited items, scheduled access, evidence and claims, and missed retrieval. Have California counsel determine whether the Self-Service Storage Facility Act applies to residential hosts and confirm any required notices and procedures before an abandoned item may be moved, sold, or disposed of. The 48-hour demo dispute window controls the simulated payout. Any launch claims deadline needs its own review. [California Self-Service Storage Facility Act](https://leginfo.legislature.ca.gov/faces/codes_displayText.xhtml?lawCode=BPC&division=8.&title=&part=&chapter=10.&article=)
- **Insurance.** Keep insurance and protection claims out of the demo. Before launch, compare existing renters or homeowners coverage for off-premises belongings with coverage offered through a licensed insurer or broker. Ask about residential host eligibility, coverage in transit, theft and water damage, limits, deductibles, and claims handling. California has a limited self-service storage insurance license. Confirm with a licensed broker and counsel whether HomeBase or its hosts qualify and how a platform-funded protection plan would be regulated. [California Department of Insurance](https://www.insurance.ca.gov/0200-industry/0050-renew-license/0200-requirements/self-service-storage/)
- **40/60 payments.** Keep the milestone schedule simulated or in Stripe test mode. For launch, evaluate a captured student charge with separate Connect transfers of 40% after midpoint check-in and 60% after retrieval plus the 48-hour dispute window. Standard online card authorizations generally last five to seven days. Stripe lists two years for US manual payouts from a connected-account balance and explicitly excludes escrow services. Confirm with Stripe the permitted delay for transfers from the platform balance for the longest booking and agree on refund, reversal, and chargeback handling before taking live payments. [Card authorization windows](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method) · [Separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers) · [Manual payouts](https://docs.stripe.com/connect/manual-payouts)
- **E-signature.** For launch, capture each party’s affirmative consent and intent to sign, record identity, agreement version and signing time, and give both parties a downloadable copy of the signed agreement. The federal E-SIGN Act recognizes electronic records and signatures for covered transactions and sets conditions for delivering legally required consumer disclosures electronically. Have counsel review the consent flow, record retention, and California notice requirements for this agreement. [15 U.S.C. § 7001](https://www.govinfo.gov/link/uscode/15/7001)

## 10. Build Plan

### 10.1 Done

- **Phase 0, setup:** Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui, design tokens, Supabase client helpers, Vercel deploy (https://homebase-students.vercel.app). Creating the Supabase project and its env vars moves to P3.
- **Phase 1, marketing pages:** landing, how it works, become a host, FAQ, plus About, Help, Privacy, Terms and Trust & Safety.
- **Demo engine (P1 + P2, Track B):** types and `useDemo()`, seed data, pricing, calculator, matching, booking state machine with separate homeowner and student signatures, 40/60 payouts, demo store, guided script, time controls, issues and refunds, boxes, notifications, AI estimator route.
- **Demo UI (Track A):** Try Demo (role picker, guided steps, demo banner), Find Storage, listing detail and booking, host earnings calculator, first portal pages.

### 10.2 Priorities (from the blueprint)

Demonstrate the mechanism convincingly before investing in production integrations.

- **P1 · Essential:** homepage, both demo roles, calculator, sample matches, simulated booking/payment, dashboards, 40/60 payout visual.
- **P2 · Differentiation:** barcode simulation, photos, time controls, interactive map, countdowns, ads, synchronized role switching, AI estimator.
- **P3 · Production (on hold):** real verification, payment integration, legal contracts, scanning, insurance, secure messaging, full admin tools. The team decided on 2026-12-05 that HomeBase stays a demo-only mockup for now: no Supabase, real auth or Stripe until that changes.

### 10.3 Work split: two tracks

The work is split by layer so two people can build in parallel and merge often.

| | **Track A · Frontend** | **Track B · Engine** |
|---|---|---|
| Owns | Pages and UI: `src/app/**`, `src/components/**` | Data, state and logic: `src/lib/demo/**`, `src/app/api/**` |
| Builds | Homepage, Find Storage, listing + booking flow, portal shell and tabs, Try Demo UI, demo control bar, admin UI | Types, seed data, pricing, calculator, matching, booking state machine, payouts, demo store, demo script, time controls, issues, AI route, Supabase/Stripe |
| Owner | Thomas | Brandon |
| GitHub label | `track: A frontend` | `track: B engine` |

**How the two tracks meet:**

1. **Contract first.** Track B's first issue publishes `src/lib/demo/types.ts` and a `useDemo()` hook backed by seed data and stubbed actions. After that merges, the type names and hook shape are frozen; changes go through a PR the other track reviews.
2. **Build against the contract.** Track A reads data only through `useDemo()` (and its selectors) and calls only its `actions`. Until an action is real, it is a no-op stub, so screens can be built and merged early.
3. **No shared files.** Each track edits only its own folders. The one shared file is `types.ts`. Wire-up (mounting `<DemoProvider>` in a layout) belongs to Track A.
4. **Small PRs to `main`.** One issue per branch (`feat/<issue#>-<slug>`), PR body says `Closes #<issue>`, the other person reviews. Run `lint`, `typecheck`, `build` (and `test` for engine work) before asking for review.
5. **Integration checkpoints.** At the end of P1 and P2, both people walk the run of show (§5.7) together on the Vercel preview; that is the "Demo Day dry run" issue.

Every issue is on GitHub with a track label, a priority milestone, acceptance criteria and its dependencies, so anyone can pick one up. Issues labeled `start here` have no dependencies. The pinned tracking issue, [#50](https://github.com/bmshin02/homebase/issues/50), lists them all in order. Track B's contract issue (#5) goes first.

## 11. Success Criteria for the Demo

- A visitor understands the problem and the product from the homepage in under 30 seconds.
- The full run of show (§5.7) fits in three minutes with no dead ends or reloads.
- A student goes from "my boxes and dates" to a signed, paid (simulated) booking in under a minute of demo time.
- Switching roles always shows the same booking in the same state.
- Reset always returns to the original sample state.
- The 40/60 payout and commission are visible and easy to explain.
