# AGENTS.md

Project instructions for every coding agent on HomeBase (Codex reads this file; Claude Code reads it through `CLAUDE.md`). Keep them here so both tools follow the same rules.

## Project

HomeBase is a peer-to-peer storage marketplace ("Airbnb for storage"). College students book short-term storage in local homeowners' spare space, mainly over the summer. HomeBase takes a fee on each booking.

- `plan.md` is the source of truth for features, data model, build phases, and open decisions. Read it before starting new work and update it when scope changes.
- `README.md` is the public overview.
- `DESIGN.md` is the design system (colors, type, components, do's and don'ts). Follow it for all UI work. Brand reference art is in `docs/brand/`.

## Status

Built and deployed on Vercel (https://homebase-students.vercel.app; merges to `main` auto-deploy): the marketing pages, the client-side demo engine (P1 and P2: pricing, matching, booking lifecycle, 40/60 payouts, time controls, boxes, issues, notifications, AI estimator), Try Demo, Find Storage, listing detail and booking, and the first portal pages.

**Scope: demo only.** HomeBase is a presentable mockup for Demo Day, not a live product. Everything runs on seeded sample data in the browser. P3 production work (Supabase, real auth, Stripe, real ID verification) is on hold; don't start it unless the team decides otherwise.

The build follows the blueprint (`docs/blueprint/Homebase_Website_Blueprint.pdf`, summarized in `plan.md` §5 and §10): a demo-first sandbox on a client-side demo engine, in priorities P1 (essential) → P2 (differentiation); P3 (production) is on hold. Work is split into **Track A · Frontend** (`src/app/**`, `src/components/**`) and **Track B · Engine** (`src/lib/demo/**`, `src/app/api/**`); every task is a GitHub issue with a track label and priority milestone. Pick an issue, branch as `feat/<issue#>-<slug>`, and say `Closes #<issue>` in the PR.

## Commands

```bash
npm install          # install dependencies
npm run dev          # dev server at http://localhost:3000
npm run build        # production build
npm run lint         # ESLint
npm run typecheck    # TypeScript, no emit
npm test             # Vitest
```

Vitest tests live next to the code they test (`src/**/*.test.ts`). Before calling work done, run `lint`, `typecheck`, `test` and `build`.

## Code layout

- `src/app/`: routes (App Router). `globals.css` holds the design tokens from `DESIGN.md`; `layout.tsx` loads the fonts.
- `src/components/ui/`: shadcn/ui components (restyled to HomeBase; `button.tsx` has the `sun` variant). Add more with `npx shadcn@latest add <name>`.
- `src/app/(marketing)/`: public pages (`/`, `/how-it-works`, `/host`, `/faq`) sharing the site header and footer.
- `src/components/brand/`: logo and hand-drawn `doodles.tsx` spot icons. `src/assets/illustrations/`: doodles cut from the logo concept art (transparent PNGs).
- `src/components/site/`: header, footer, FAQ accordion, and marketing building blocks (`Section`, `StepCard`, `Feature`, `CtaBand`, `Highlight`, `Annotation`).
- `src/app/student/`, `src/app/homeowner/`: the two portals, one page per tab. Tab list and empty-state copy live in `src/components/portal/nav.ts`.
- `src/components/portal/`: portal shell (top bar, role sidebar, mobile drawer, demo banner slot) and building blocks (`StatCard`, `InfoCard`, `StatusBadge`, `Countdown`, `EmptyState`, `PageHeader`).
- `src/content/faq.ts`: FAQ copy, used by `/faq` and `/host`.
- `src/lib/demo/` (Track B): demo engine. `types.ts` is the contract between tracks; read data through `useDemo()` only.
- `src/lib/supabase/`: `client.ts` (browser) and `server.ts` (server-only) Supabase clients.
- `.env.example`: every env var the app uses. Copy to `.env.local`.

## Stack

- Next.js 16 (App Router, Turbopack) + TypeScript. This version differs from older Next.js; read `node_modules/next/dist/docs/` before writing Next-specific code (see the Next.js note at the end of this file). Middleware is now called a proxy.
- Tailwind CSS v4 + shadcn/ui (Base UI primitives). Use tokens like `bg-primary`, `bg-sun`, `text-ink`, `bg-primary-tint`, `font-heading`, `font-hand`, `shadow-float`, never raw hex in components.
- Supabase: Postgres, Auth, Storage
- Stripe Connect in test mode (booking payments + platform fee)
- Claude API for the space estimator and listing recommendations
- Mapbox or Leaflet for maps
- Vercel for hosting

## Conventions

- **Git:** never add `Co-Authored-By` trailers or any AI attribution to commit messages or PR descriptions. The person committing is the only author.
- Don't push straight to `main` unless asked; use a branch.
- **AI calls:** call the Claude API only from server routes, never from the browser. Keep the API key in env vars, never in code. Ask the model for a fixed JSON schema so estimates can feed search filters directly.
- **Privacy:** show only an approximate location for listings publicly; reveal the exact address only after a booking is confirmed.
- **Demo data:** payments stay in Stripe test mode and ID verification is mocked until the team decides otherwise.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
