# Project tasks

## Current phase

**Phase 1 — Foundation, authentication, staff/HR and design shell**
(planned 2026-12-24; Board approved `SPEC.md` and this phase plan on 2026-12-24
via interaction `52acfc60-b1bd-42b0-a1d2-892f861b61ef`; executing on phase branch
`factory/phase-1-foundation` from planning base `af4d778` on `main`).

Execution chain (Paperclip sub-issues): RYA-29 Acceptance Engineer → RYA-30
Implementer (blocked by RYA-29) → RYA-31 Independent Verifier (blocked by RYA-30).
Local-only; no push, merge or PR without explicit Board approval.

Phase 1 is detailed below (P1-T1–P1-T9). Later phases are described only in
`ROADMAP.md` and will be detailed here after the previous phase receives an
independent verified `PASS`. Tasks are marked complete only from verified PASS
evidence, never from an implementer report alone.

## Approved Zone 1 decisions (Board answers, 2026-12-24)

Board answers from Paperclip interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`:

1. **Q-001 Workspace/tenancy:** seeded-business option, with the explicit
   constraint that the app is **solely for one singular business** — no public
   signup, no multi-tenant/org switching. Staff logins (manager + employees)
   for the seeded business.
2. **Q-002 Payroll:** Australia payroll-ready calculation (`au_payroll_ready`):
   AUD, pay rates, ordinary/overtime, weekend/public-holiday penalties,
   allowances/deductions, superannuation, PAYG estimate, pay runs, payslips,
   CSV export. No STP/ATO lodgement or bank payments.
3. **Q-003 Stack/persistence:** Next.js + TypeScript + SQLite
   (`next_sqlite`), self-contained local app, no external accounts/keys.
4. **Q-004 HR/module scope:** lightweight HR plus Rostering/Timesheets/Payroll
   **and team messaging + news feed**. Excludes deeper HR documents/onboarding/
   certifications/tasks/AI scheduling.
5. **Q-005 PWA offline:** offline shell + cached schedule/timesheets with
   online-only writes (`cached_read_only`).
6. **Q-006 Additional:** no answer/additional requirement.

Planning defaults proposed for approval with this plan (recorded as `Q-009`
and `Q-010` in `ANSWERS.md`):

- Payroll defaults: `Australia/Sydney`, AUD, 8h daily overtime threshold,
  1.5× overtime, penalty multipliers weekday 1.0 / Saturday 1.25 / Sunday 1.5
  / public holiday 2.5, super 12% on ordinary-time earnings, PAYG estimate
  using seeded 2025–26 resident brackets + 2% Medicare levy; integer cents and
  minutes; formulas frozen in `SPEC.md`.
- Seed: brand `harbourline`; business **Kestrel Pavilion**; locations
  **Kestrel Pavilion** and **North Quay**; areas Floor Lead (`#40406d`), Guest
  Desk (`#1f77bc`), Reception (`#108f6e`), Kitchen (`#ba4993`); manager
  `maya@kestrel.test` and eight seeded employee accounts, all password
  `demo1234` documented in `README.md`.

## Phase 1 tasks (planned 2026-12-24)

### P1-T1 Project scaffold, local gate, test harness and docs

- **Scope:** initialize Next.js (App Router) + TypeScript strict + Tailwind
  CSS 4 + SQLite (`node:sqlite`) project; self-hosted Inter/Roboto fonts via
  `@fontsource`; ESLint; Node test runner for unit/integration tests; Playwright
  E2E config with an isolated temporary SQLite database and a deterministic
  server command; npm scripts `dev`, `build`, `start`, `lint`, `typecheck`,
  `test`, `test:e2e`, `gate` (`lint && typecheck && test && build`),
  `db:reset`; `AGENTS.md` documenting exact commands and repository rules;
  `README.md` covering local run, demo credentials, PWA and auth notes; expand
  `.gitignore` to exclude `node_modules/`, `.next/`, `.env*` secrets,
  `*.db`/SQLite files, Playwright output and `.pipeline/`; add basic smoke
  tests proving the app boots and the gate works. Do not add external network
  dependencies at runtime/build where avoidable. Read installed Next.js docs
  before using App Router APIs.
- **Acceptance criteria:** AC-8 (baseline manifest/SW wiring may land here or
  in P1-T8), AC-34.
- **Automated validation:** `npm run gate`; `npm run test:e2e`;
  `npm run db:reset`; `git diff --check`.
- **Manual validation:** fresh `npm run dev` loads the login screen with no
  console errors; `npm test` exercises real tests (not placeholder skips).
- **Dependencies or blockers:** none (first task on the phase branch).
- **Rollback:** revert the P1-T1 commit(s); remove generated `data/`, `.next/`,
  `node_modules/` locally; no remote push.

### P1-T2 SQLite database layer, migrations, seed and reset

- **Scope:** SQLite connection/transaction helper using `node:sqlite`
  (`DatabaseSync`), parameterised statements only, schema migrations table and
  idempotent runner, `DATABASE_PATH` env override (default `data/harbourline.db`,
  ignored by git), automatic migrate/seed on first run, `npm run db:reset`
  drop-and-reseed for deterministic tests/demos. Foundation tables: business/
  settings (name, timezone `Australia/Sydney`, currency `AUD`, week start),
  locations, areas (name, colour hex), users (email unique, `password_hash`,
  `role` `manager|employee`, `active`, timestamps), sessions (hashed token,
  user id, expiry, revoked), employee profiles (legal/preferred names, phone,
  employment type, start date, primary location, area, hourly rate cents,
  leave balances annual/sick days), plus schema groundwork for later phases as
  appropriate. Seed exact SPEC business/locations/areas/accounts/rates/balances;
  seed idempotently and deterministically without random IDs; hash demo
  password `demo1234` with the same hasher as auth (no plaintext).
- **Acceptance criteria:** AC-1, AC-5, AC-33.
- **Automated validation:** `npm run db:reset && npm test` (tests cover seed
  counts/values, password not plaintext, idempotence, persistence across
  reconnects, parameterised queries/transactions, temp DB isolation); `npm run
  gate`.
- **Manual validation:** start app twice against the same DB file and confirm
  data persists and does not duplicate; run `npm run db:reset` and confirm
  baseline restored; inspect DB file is gitignored.
- **Dependencies or blockers:** P1-T1 scaffold.
- **Rollback:** revert P1-T2 commit(s); delete local DB file and re-run
  `npm run db:reset`; later schema phases will add new migrations rather than
  editing this baseline destructively.

### P1-T3 Authentication, server sessions and login UI

- **Scope:** password hashing with Node `scrypt` + per-user salt and
  timing-safe comparison; `POST` login/logout endpoints (or server actions with
  route wrappers for testability); random session token stored hashed in
  SQLite with expiry/revocation; cookie `harbourline_session` with `HttpOnly`,
  `SameSite=Lax`, `Path=/`, `Secure` in production, documented max-age (e.g.
  30 days); generic login failure message; redirect signed-in users away from
  `/login`; logout clears cookie + revokes server session; route/API guard
  helpers; login page implementing both desktop and mobile taste (brand mark,
  email/password, demo-account hint in dev/README not password in prod UI? keep
  demo hint acceptable since seeded demo). Add unit/integration tests and
  Playwright login/logout/session-revocation flows.
- **Acceptance criteria:** AC-2, AC-33.
- **Automated validation:** `npm test` (hash/verify, token hashing, cookie
  flags, expired/revoked session rejected, deactivated user rejected); `npm run
  test:e2e` (redirect to login, login success/failure, logout revokes session,
  protected page/API denied after logout); `npm run gate`.
- **Manual validation:** sign in as seeded manager and employee, reload to
  confirm persistence, log out and confirm protected URL redirects to `/login`.
- **Dependencies or blockers:** P1-T2 database/seed.
- **Rollback:** revert P1-T3 commit(s); existing seeded sessions can be cleared
  via `npm run db:reset`.

### P1-T4 RBAC, validation and authorization hardening

- **Scope:** central guards used by every page/action/route handler
  (`requireUser`, `requireManager`, own-record checks); role/ownership rules
  for Phase 1 resources (staff, profile, settings) with consistent JSON errors
  (`400/401/403/404/409`) and form errors; input validation helpers (required
  fields, email format, enums, money → integer cents, non-negative leave
  balances, colour hex); transactional multi-record writes where needed;
  never leak password hashes/tokens/stack traces; honeypot/IDOR tests. Ensure
  future modules have a documented pattern to extend the same guard layer.
- **Acceptance criteria:** AC-2, AC-3, AC-33.
- **Automated validation:** `npm test` (guard unit/integration tests:
  unauthenticated 401/redirect, employee 403 on manager endpoints, cross-user
  resource mutation denied, malformed payloads rejected with no partial writes,
  duplicate email conflict, forged ids); `npm run test:e2e` (unauth redirect,
  employee blocked from `/staff` and manager APIs); `npm run gate`.
- **Manual validation:** attempt employee session against manager settings/
  staff URLs and API calls; confirm friendly denial and no data change.
- **Dependencies or blockers:** P1-T3 auth.
- **Rollback:** revert P1-T4 commit(s); auth remains usable with earlier guards
  restored.

### P1-T5 Staff/HR management and employee profile

- **Scope:** manager `/staff` directory (list, search, filters by location/area/
  status, seeded staff visible) and create/edit/deactivate/reactivate flows
  for all AC-4 fields including role, employment type, pay rate AUD → cents,
  leave balances; validate uniqueness/conflicts; employee `/profile` self-edit
  (preferred name, phone) and change-password (requires current password);
  manager can also view/edit own profile; responsive desktop table/cards +
  mobile card layout matching taste; show role/location/area/pay rate/leave
  balances. No deactivation of the last active manager; deactivated users
  blocked from login and excluded from future assignment.
- **Acceptance criteria:** AC-4, AC-6, AC-7, AC-33.
- **Automated validation:** `npm test` (staff create/update/deactivate, email
  uniqueness, cents conversion, self-only profile fields, password change
  validation/audit); `npm run test:e2e` (manager creates/edits/deactivates
  employee, employee logs in until deactivated then rejected, employee edits
  own profile/password); `npm run gate`; `npm run test:e2e`.
- **Manual validation:** desktop and 390px viewport staff/profile review for
  taste and no overflow; verify seeded employee list matches SPEC.
- **Dependencies or blockers:** P1-T2, P1-T4.
- **Rollback:** revert P1-T5 commit(s); DB reset restores baseline staff data.

### P1-T6 Business settings, locations and areas

- **Scope:** manager `/settings` page using vertical-rail tab pattern (Profile/
  Business/Locations/Areas, matching desktop taste) and mobile-friendly
  equivalent; view/edit business name, timezone, currency, week start; CRUD
  locations (name + optional address/state) and areas (name + colour) with
  validation and safe deletion rules (reject deleting a location/area in use,
  or document safe handling); persist via API/actions; reflect updated business
  name/locations/areas in shell/selectors; role-guard all mutations.
- **Acceptance criteria:** AC-5, AC-6, AC-7, AC-33.
- **Automated validation:** `npm test` (settings validation, location/area CRUD,
  in-use deletion rejected, invalid colour rejected, employee forbidden);
  `npm run test:e2e` (manager edits business name/area colour/location, reload
  persists, changes appear in selectors/shell); `npm run gate`.
- **Manual validation:** visual check of settings rail/forms desktop + mobile;
  confirm settings persistence after `npm run dev` restart.
- **Dependencies or blockers:** P1-T2, P1-T4.
- **Rollback:** revert P1-T6 commit(s); DB reset restores seeded settings.

### P1-T7 Design system, responsive app shell and placeholder routes

- **Scope:** implement design tokens/CSS variables for desktop and mobile from
  `deputy_extract_taste` (palette, type scale, radii, borders, shadows,
  reduced-motion); load self-hosted Inter + Roboto; shared UI primitives
  (buttons primary/utility/soft-mint/green/danger, inputs/forms, cards, status
  pills, badges, tabs, dialogs/popovers, tables) with focus-visible states and
  accessible labels; desktop app shell (64px top bar with harbourline mark/
  wordmark, flat `#d8d8d8` active tab, role-appropriate nav Home/Me, Schedule,
  Timesheets, Team, Payroll, Staff, Settings, notification bell placeholder,
  profile menu/logout); mobile app shell (lilac ground, white 16px cards,
  floating pill bottom nav Home/Team/Schedule/Timesheets fixed ~87% width x
  52px with safe bottom padding, top app bars, profile access to additional
  role links); responsive page routes `/home`, `/schedule`, `/calendar`,
  `/timesheets`, `/team`, `/payroll`, `/staff`, `/settings`, `/profile` with
  tasteful placeholders where later phases will fill content (no 404s from
  any nav item); login page polished; zero horizontal overflow at 390px and
  1280px. Accessibility baseline (labels, focus, reduced motion, touch targets).
- **Acceptance criteria:** AC-6, AC-7.
- **Automated validation:** `npm test` (token helper/components where pure);
  `npm run test:e2e` (desktop nav/active tab/token computed styles; mobile
  floating pill nav visible/fixed, no horizontal overflow at 390px, role-based
  nav differences, placeholder routes load for manager/employee, logout menu
  accessible); `npm run gate`.
- **Manual validation:** compare desktop shell/schedule placeholder and mobile
  shell against `deputy_extract_taste` palette/typography/nav screenshots;
  keyboard tab through nav/login/settings; confirm no pure-black/heavy-shadow/
  pill-CTA violations.
- **Dependencies or blockers:** P1-T3 (authenticated shell), P1-T5/T6 pages to
  host.
- **Rollback:** revert P1-T7 commit(s); earlier routes remain functional with
  minimal styles.

### P1-T8 PWA manifest, icons and service-worker baseline

- **Scope:** manifest (name `harbourline`, short_name, description, start_url
  `/home` or `/`, display `standalone`, theme/background colours from taste,
  icons 192/512/maskable served from `/public` and reachable unauthenticated);
  generate proper PNG icon assets (brand mark; valid sizes); `/sw.js` served at
  root scope `/` with install/activate/`skipWaiting`/`clients.claim` and safe
  shell precache + offline fallback page (no authenticated data caching yet);
  client registration component mounted in root layout; metadata themeColor/
  viewport/apple touch icon; ensure service worker does not break dev or Playwright.
- **Acceptance criteria:** AC-8.
- **Automated validation:** `npm test` (manifest fields/icon dimensions or
  endpoints, `/sw.js` content/scope, icons unauthenticated); `npm run
  test:e2e` (manifest link + SW registration succeed, no console errors);
  `npm run build && npm start` manual/automated HTTP checks; `npm run gate`.
- **Manual validation:** Chromium DevTools Application → Manifest shows
  installable with valid icons; install app window opens standalone; offline
  shell fallback does not show a blank error page (data caching comes Phase 5).
- **Dependencies or blockers:** P1-T1 scaffold, P1-T7 shell/design tokens.
- **Rollback:** revert P1-T8 commit(s); app remains usable without SW
  registration.

### P1-T9 Phase 1 regression, documentation and gate hardening

- **Scope:** consolidate/extend tests for all Phase 1 ACs; ensure Playwright
  uses isolated test DB and runs deterministically; make `npm run gate` and
  `npm run test:e2e` pass from a clean checkout/install; update `README.md`
  (run instructions, demo credentials, env `DATABASE_PATH`, auth/PWA behavior,
  command list), `AGENTS.md` (required local checks), `.gitignore`; verify
  `git diff --check`, no secrets/generated DBs/stray files; record test
  evidence in TASKS as tasks complete (leaving phase sign-off for Independent
  Verifier PASS); note any residual risk honestly for the verifier.
- **Acceptance criteria:** AC-1–AC-8, AC-33, AC-34.
- **Automated validation:** `npm run db:reset`; `npm run gate`; `npm run
  test:e2e`; `git diff --check`; `git status --short` (only intended files).
- **Manual validation:** end-to-end walkthrough as manager and employee from
  fresh `npm run db:reset`; desktop + mobile screenshots/taste check; PWA
  installability check; review README instructions for a new developer.
- **Dependencies or blockers:** P1-T1–P1-T8.
- **Rollback:** revert specific task commits; do not rewrite history; final
  phase rollback is reverting all Phase 1 branch commits locally.

## Rollback notes (Phase 1)

- All work stays local on `factory/phase-1-foundation`; nothing is pushed,
  merged or released without explicit Board approval.
- Each task is committed as a reviewable batch so a defect can be reverted with
  `git revert <sha>` without touching unrelated tasks.
- The SQLite database is regenerable at any time with `npm run db:reset`;
  never commit DB files.

## Completed

<!-- Move tasks here only after their AC-N and independent verification pass. -->
