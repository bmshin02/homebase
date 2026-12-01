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
- **HomeBase** takes a fee on each booking.

**Trust and safety:** identity verification, clear storage agreements, and two-way reviews.

**Launch strategy:** start with one campus, recruit hosts near it, then expand.

## 4. Target Market

- **Primary customer:** international and out-of-state college students who leave campus over the summer and need somewhere nearby to keep their belongings.
- **Secondary:** any student who is traveling, interning elsewhere, or between housing leases.
- **Supply side:** local homeowners and renters near campus with spare garage, basement, attic, or room space who want extra income.

---

## 5. Website Features

### 5.1 MVP (must have for the demo)

**Public / marketing**
- Landing page: hero with tagline, the problem, how it works (for students and for hosts), trust features, call to action.
- "Become a host" page.
- About / FAQ.

**Accounts**
- Sign up / log in with email (a `.edu` email check for students).
- Role choice: Student, Host, or both.
- Profile page with photo, school, and a "verified" badge.

**Listings (host side)**
- Create/edit a listing: title, description, photos, address (only an approximate location is shown publicly), space type (closet / room / garage / basement), size (sq ft and/or "fits ~N boxes"), price per month, available date range, rules (climate-controlled, access hours, no perishables, etc.).
- Host dashboard: my listings, incoming booking requests, earnings.

**Search & compare (student side)**
- Search by campus/location and dates.
- Filters: price, space size, space type, distance from campus, date availability.
- Results as a list plus a map view.
- Listing detail page: photos, details, host profile, reviews, price breakdown.

**AI features** (see §6)
- Space estimator: student enters a list of belongings, AI estimates the space they need.
- Recommendations: listings ranked by fit with that estimate, plus price, dates, and distance.

**Booking**
- Request to book → host accepts/declines.
- Storage agreement shown and accepted by both sides at booking (dates, items, price, access, liability terms).
- Payment at checkout with HomeBase's fee itemized (test mode for the demo).
- Student dashboard: upcoming/active/past bookings.

**Trust**
- Identity verification step (mocked for the demo; real provider later).
- Reviews and ratings after a booking ends, both directions.
- Basic messaging between student and host for a booking.

### 5.2 Later (post-MVP)
- Real ID verification (e.g. Stripe Identity).
- Photo check-in/check-out of stored items.
- Pickup/drop-off add-on (moving help).
- Item insurance / protection plan.
- Multi-campus expansion and campus ambassador program.
- AI listing helper for hosts (writes a description and suggests a price from photos and location).

---

## 6. How HomeBase Uses AI

1. **Space estimator.** The student types or pastes a list of belongings ("2 suitcases, mini fridge, 6 boxes, bike, desk chair"). An LLM returns a structured estimate: approximate cubic feet / sq ft, a size category (Small closet / Half room / Full room / Garage bay), and a suggested box count. Optional: estimate from photos.
2. **Listing recommendations.** Listings that fit the estimated space and the student's dates are ranked by fit, price, and distance, and the AI writes a short reason for each pick ("Fits your 6 boxes + bike, 0.8 mi from campus, under budget").
3. **(Later) Host listing assistant.** Writes the listing description and suggests a competitive price.
4. **(Later) Support/FAQ assistant.** Answers common questions about agreements, access, and policies.

Implementation: call the Claude API (`claude-sonnet-5-5` for estimation and recommendations) from a server route, with a fixed JSON output schema so the estimate can feed the filters directly. Never call it from the browser.

---

## 7. Tech Stack (proposed)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | One codebase for pages and API routes; easy to deploy |
| Styling | **Tailwind CSS** + shadcn/ui | Fast to build a clean, consistent UI |
| Auth + DB + file storage | **Supabase** (Postgres, Auth, Storage) | Free tier; email auth, row-level security, image uploads |
| Maps | **Mapbox** or Leaflet + OpenStreetMap | Map search view, distance from campus |
| Payments | **Stripe Connect** (test mode) | Marketplace payouts to hosts with a platform fee |
| AI | **Claude API** (Anthropic SDK) | Space estimator and recommendations |
| Hosting | **Vercel** | Free, zero-config Next.js deploys |

## 8. Data Model (first pass)

- **users**: id, name, email, role (student/host/both), school, avatar_url, verified (bool), created_at
- **listings**: id, host_id → users, title, description, space_type, size_sqft, capacity_boxes, price_per_month, address, lat, lng, available_from, available_to, rules, photos[], is_active
- **bookings**: id, listing_id, student_id, start_date, end_date, items_description, estimated_size, status (requested/accepted/declined/active/completed/cancelled), subtotal, platform_fee, total, agreement_accepted_at
- **reviews**: id, booking_id, author_id, target_id, rating (1–5), comment
- **messages**: id, booking_id, sender_id, body, created_at
- **space_estimates**: id, user_id, items_input, result_json, created_at

**Revenue model:** platform fee on each booking (start at ~10–15%, charged to the student, shown as its own line at checkout). Exact rate TBD.

## 9. Open Items / Decisions Needed

The following defaults from [issue #4](https://github.com/bmshin02/homebase/issues/4) are provisional for the demo. Track B will use them as named engine constants. Team confirmation and verification against the engine config are pending.

| Decision | Provisional demo default |
|---|---|
| Demo campus | UC Irvine |
| Storage pricing | Monthly rate, prorated by day |
| Commission | 12% of storage, charged to the student as a separate checkout line |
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

## 10. Build Phases

**Phase 0: Setup**
- [x] Init Next.js 16 + TypeScript + Tailwind v4 + shadcn/ui.
- [x] Brand basics: name, tagline, colors, logo, fonts. Defined in `DESIGN.md` (logo concept 3 in `docs/brand/`); tokens wired into Tailwind/shadcn (`src/app/globals.css`) and `next/font`.
- [x] Supabase client helpers and `.env.example`.
- [ ] Create the Supabase project and fill in `.env.local`.
- [x] Deploy to Vercel: project `homebase`, live at https://homebase-students.vercel.app, connected to GitHub (merges to `main` deploy to production; PRs get preview URLs).
- [ ] Add the Supabase env vars in Vercel once the project exists.

**Phase 1: Landing page**
- [x] Landing (`/`), How it works (`/how-it-works`), Become a host (`/host`), FAQ (`/faq`). This alone is enough for the pitch presentation.
- [ ] Team review of draft copy in `src/content/faq.ts` that depends on open decisions (banned items, damage/liability, launch campus).
- [ ] Turn "Host sign-up opens soon" into a real sign-up link in Phase 2.

**Phase 2: Accounts & listings**
- Auth, profiles, roles.
- Host listing create/edit with photo upload.
- Seed ~15–20 realistic fake listings around the launch campus.

**Phase 3: Search & listing pages**
- Search with filters, list + map view, listing detail page.

**Phase 4: AI**
- Space estimator page/modal → structured result.
- Recommendations ranked by the estimate, with reasons.

**Phase 5: Booking & payments**
- Request/accept flow, storage agreement, Stripe Connect test checkout with the platform fee, dashboards.

**Phase 6: Trust**
- Mock ID verification + badge, reviews, booking messages.

**Phase 7: Polish & demo**
- Mobile responsiveness, empty/loading/error states, accessibility pass.
- A scripted demo path: student estimates space → gets recommendations → books → host accepts → review.

## 11. Success Criteria for the Demo

- A visitor understands the problem and the product from the landing page in under 30 seconds.
- A student can go from "list of my stuff" to a confirmed (test) booking in under 3 minutes.
- A host can create a listing with photos in under 5 minutes.
- The AI estimate gives a reasonable size for a typical dorm move-out list.
