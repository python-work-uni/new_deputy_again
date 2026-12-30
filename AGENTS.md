# harbourline repository guide

This repository builds **harbourline**, a single-business workforce app for
**Kestrel Pavilion** (Next.js App Router, TypeScript strict, Tailwind CSS 4,
SQLite via Node's built-in `node:sqlite` locally; Cloudflare D1 on the
production Worker via vinext). Implementation work and tests run locally.
Per Board approval (2026-12-25, RYA-52), the previous local-only rule is
amended for the approved hosting path: **push to `main` and deploy only after
an Independent Verifier PASS through the approved GitHub Actions pipeline**, or
with explicit Board approval for any other release action. Never commit
secrets, tokens, `.env*` files, Cloudflare credentials or D1 data dumps.

## Required local checks

Run focused checks while iterating, then the complete local gate before
committing:

```bash
npm run db:reset
npm run lint
npm run typecheck
npm test
npm run build
npm run gate
npm run test:e2e
```

- `npm run lint` — ESLint (Next.js core-web-vitals + TypeScript config).
- `npm run typecheck` — `tsc --noEmit` with strict TypeScript.
- `npm test` — Node test runner (`node --test`); discovers
  `tests/**/*.test.mjs`, including the Phase 1 acceptance suite.
- `npm run build` — production Next.js build.
- `npm run gate` — runs `npm run lint && npm run typecheck && npm test && npm run build` in that order.
- `npm run test:e2e` — Playwright against a production server on
  `http://localhost:3107` with an isolated SQLite database at
  `.tmp/e2e/harbourline-e2e.db`; the web server command resets the DB, builds
  and starts the app.
- `npm run db:reset` — deletes and recreates the SQLite database at
  `process.env.DATABASE_PATH || data/harbourline.db` and seeds the deterministic
  Kestrel Pavilion baseline (local/test only; never run in production).
- `npm run dev` — local development server.
- Phase 7 Cloudflare commands (pinned in the `TASKS.md` Phase 7 acceptance
  contract): `npm run build:worker` builds the vinext Cloudflare Worker;
  `npm run preview:worker` serves the built Worker on port 3109 against local
  D1 state (`HARBOURLINE_WORKER_STATE_DIR`, default `.tmp/worker-state`);
  `npm run db:migrate:local` / `npm run db:migrate:remote` apply the
  D1-compatible `migrations/001`–`009` (including `007_phase13_location.sql`,
  `008_phase14_pay_categories.sql` and
  `009_phase15_week_shift_templates.sql`); `npm run bootstrap:manager -- --local`
  / `--remote` creates the one private production manager from
  `BOOTSTRAP_MANAGER_EMAIL` + `BOOTSTRAP_MANAGER_PASSWORD` or
  `BOOTSTRAP_MANAGER_PASSWORD_HASH`; `npm run provision:staff -- --local` /
  `--remote` (Phase 11) atomically provisions the Board-approved 24 named
  `@digipark.com.au` accounts on the production baseline (remote requires
  `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` and fails closed; one-time
  only, refuses re-runs/drift, never prints credentials/hashes);
  `npm run smoke:live` checks `WORKER_URL`.
  Details and rollback/rotation/lockout guidance live in
  `docs/CLOUDFLARE_DEPLOYMENT.md`. Never put Cloudflare tokens, account
  secrets or bootstrap passwords in the repo; local tests must not require
  Cloudflare credentials.

## Repository layout

- `src/app/` — App Router pages, route handlers (`src/app/api/**`) and the
  public PWA endpoints (`manifest.webmanifest`, `/offline`, root layout).
- `src/app/(app)/` — authenticated application shell and routes (`/home`,
  `/schedule`, `/calendar`, `/timesheets`, `/team`, `/payroll`,
  `/pay-categories`, `/profile`, `/staff`, `/settings`).
- `src/components/` — client UI (shell, login, staff directory, pay
  categories, settings, profile, service-worker registration).
- `src/lib/` — portable async SQL data layer (`sql.ts`, `node-sql.ts`, local
  `db.ts`, Worker `db-worker.ts`), migrations/seed, password hashing, sessions,
  auth guards, validation, consistent API errors, production bootstrap
  (`bootstrap.ts`), profile security (`profile-security.ts`), person-name
  formatting (`names.ts`), one-time provisioning (`provision-staff.ts`) and
  data stores (rostering, timesheet/clock, payroll, pay-categories, team/
  dashboard).
- `scripts/` — `reset-db.ts` (`npm run db:reset`) plus Phase 7 Worker D1
  migration, production bootstrap, local preview and live smoke scripts.
- `migrations/` — canonical D1-compatible SQL schema migrations `001`–`009`
  (Phase 12 adds `006_phase12_schedule_areas.sql`; Phase 13 adds
  `007_phase13_location.sql`, consolidating legacy `Kestrel Pavilion` /
  `North Quay` locations to the single `Digipark Sydney` baseline in place;
  Phase 14 adds `008_phase14_pay_categories.sql` creating `pay_categories`,
  nullable `employee_profiles.pay_category_id` + index and baseline-guarded
  default categories while leaving existing staff unassigned and rates
  unchanged; Phase 15 adds `009_phase15_week_shift_templates.sql` creating
  `week_template_slots` with six baseline-guarded default template slots).
- Phase 15 Schedule UX routes — manager-only `/api/week-template` (GET/POST and
  `/api/week-template/[id]` PATCH/DELETE), `/api/schedule/load-defaults`,
  `/api/schedule/copy-week`, `/api/shifts/[id]/clone` and the extended
  `/api/shifts/publish-all` safeguard modes; pure helpers live in
  `src/lib/schedule-template.ts`, template storage in
  `src/lib/week-template-store.ts`, and the Week template dialog in
  `src/components/WeekTemplateDialog.tsx`.
- `docs/CLOUDFLARE_DEPLOYMENT.md` — Cloudflare Workers + D1 deployment,
  bootstrap, rollback, secret rotation and emergency lockout runbook.
- `.github/workflows/deploy.yml` — fail-closed gate + migrate + build + deploy
  `digipark` + live smoke pipeline (push to `main` / `workflow_dispatch`).
- `public/` — service worker `/sw.js` and PNG PWA icons.
- `tests/acceptance/` — Node acceptance tests (do not weaken or skip).
- `e2e/` — Playwright acceptance tests and support helpers (do not weaken or
  skip).
- `SPEC.md`, `ROADMAP.md`, `TASKS.md`, `MAP.md`, `ANSWERS.md` — canonical
  planning documents; do not mark tasks/ACs complete without verifier PASS
  evidence.

## Data and security rules

- `DATABASE_PATH` overrides the SQLite path; default is
  `data/harbourline.db`. Both are gitignored; never commit `.db`, `.sqlite`,
  `.env` or `.pipeline/` files.
- Use parameterised SQL only. Application stores use the async SQL interface
  (`SqlDatabase.prepare().bind().first/all/run()` and atomic `batch()` for
  multi-record writes); the local Node adapter uses `node:sqlite` with a
  transaction inside `batch`, while the Worker uses D1's atomic `batch` and
  never imports `node:sqlite`/`node:fs` or runs demo seeding. D1-compatible
  schema lives in `migrations/*.sql`; local `/api/health` probes the DB through
  the same async layer.
- Passwords are stored only as `scrypt$<salt>$<derived>` salted hashes
  (`src/lib/password.ts`). Sessions store only a SHA-256 hash of a random token
  in `sessions.token_hash`; the raw token lives only in the
  `harbourline_session` cookie (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure`
  in production, 30-day max-age).
- Server-side auth/RBAC is mandatory on every page, route handler and mutation:
  use `requirePageUser` / `requireManagerPage` for pages and
  `requireApiUser` / `requireApiManager` for route handlers. Never trust
  client-supplied user IDs, roles or prices.
- API errors use the consistent `{ "error": string }` JSON shape with statuses
  `400/401/403/404/409`; never return stacks, password hashes, session tokens or
  plaintext passwords.
- Seed/reset is deterministic and idempotent; demo credentials in `README.md`
  are local test data, not production secrets. Production D1 is initialized
  only by migrations plus a one-time private manager bootstrap from secrets
  (never the demo seed); production must never contain `demo1234` accounts.
  Phase 11's Board-approved `Demo1234` onboarding exception applies only to
  the 24 named `@digipark.com.au` accounts provisioned by `provision:staff`;
  seeded local demo accounts keep lowercase `demo1234`, newly created Staff
  accounts default to `Demo1234`, and production never runs `db:reset`/the
  demo seed.
- Self-service `/profile` email/password changes require current-password
  verification and an explicit in-app confirmation dialog; emails use the
  fixed `@digipark.com.au` domain after trim/lowercase; success atomically
  updates the credential, revokes every active session for that user and
  clears the `harbourline_session` cookie (redirect to `/login`), while
  preferred name/phone edits stay non-signing-out.
- Cloudflare deployment: Worker name `digipark`, D1 binding `DB`, Workers Free
  plan, no secrets in `cloudflare.config.ts`/`wrangler` config; CI/CD secrets
  live only in GitHub Actions (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`)
  and Paperclip secure storage, never in comments or commits.

## UI and PWA conventions

- Design tokens are CSS custom properties on `:root` in `src/app/globals.css`
  (`--hl-desktop-*`, `--hl-mobile-*`). Desktop uses Inter, white ground, plum
  ink `#1e163c`, 8px radius and a 64px top bar with a flat `#d8d8d8` active
  nav tab. Mobile (<=767px) uses Roboto, lilac ground `#f3f2f7`, white 16px
  cards and a fixed floating pill bottom nav.
- Fonts are self-hosted through `@fontsource/inter` and `@fontsource/roboto`;
  do not add external font/CDN/service requests.
- New UI should include visible labels, keyboard focus-visible styles, touch
  targets of at least 40px on mobile and no horizontal overflow at 390px or
  1280px.
- The Phase 5 service worker (`public/sw.js`, shell cache
  `harbourline-shell-v2`) precaches the offline shell, manifest and icons and
  caches authenticated GET responses only for `/api/schedule`, `/api/calendar`
  and `/api/timesheets` network-first under per-user
  `harbourline-user-<id>-v2` caches. Never cache or queue mutations (`POST`
  etc.), auth/login or other API paths; offline writes fail cleanly with a
  visible online-only `role="alert"` and no replay. Logout/session change
  clears `harbourline-user-*` caches while keeping the shell cache.
- Production registers `/sw.js` at scope `/`; local dev stays dev-safe. The
  authenticated shell shows an offline `role="status"` banner when
  `navigator.onLine === false`.
- Never weaken, skip, delete or rewrite acceptance tests to force a green
  check. If a criterion is contradictory or impossible, stop and report a spec
  defect.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
