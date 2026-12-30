# Project roadmap

Canonical acceptance criteria live in [SPEC.md](SPEC.md) (`AC-1`–`AC-69`).
Phases are ordered so each has a demonstrable outcome and its own single phase
branch (`factory/phase-N-<slug>`). Each phase is executed only after the
previous phase reaches a verified `PASS`, with the per-phase Acceptance →
Implement → Independent Verify chain and the max-3 fix-round cap. Phases 1–5
are complete and were local-only; Phase 7 (Board-approved 2026-12-25) adds
Cloudflare Workers + D1 hosting with push-to-main and auto-deploy after an
independent verifier PASS via the approved CI/CD pipeline (other release
actions still require explicit Board approval). RYA-51 added the Deputy
employee UI/UX enhancement on `factory/phase-6-deputy-uiux` and merged as PR
#2 (`ba9c801`) before Phase 7 started. Phases 9–10 (RYA-66, Board-clarified
2026-12-26) extend the Deputy mobile UI/UX to manager mobile accounts while
preserving manager functionality and the desktop manager design. Phase 11
(RYA-78, Board-clarified 2026-12-27) provisions the 24 named
`@digipark.com.au` production staff accounts and adds confirmed self-service
email/password changes with all-session sign-out. Phase 12 (RYA-84,
Board-clarified 2026-12-28) replaces the default areas with six fixed shift
areas, adds inline manager area management with reassignment, manager-only
daily/weekly base-rate cost on the schedule, and a left employee list with
desktop drag-and-drop assignment plus accessible fallback. Phase 13 (RYA-95,
Board-clarified 2026-12-28) adds the per-employee current-week assigned-hours
counter to that desktop employee strip and consolidates the baseline/production
location to a single `Digipark Sydney` location with manager-addable locations
retained. Phase 14 (RYA-99, Board-clarified 2026-12-30) adds manager-only Pay
Categories with default/editable Normal/Sunday/Public-holiday rates, mass
employee assignment and category-driven Schedule cost/Payroll. Phase 15
(RYA-104, Board-specified 2026-12-30, verified PASS at `b9a24bf`) speeds up
weekly roster building with a persisted Default Week Template, explicit Load
default shifts and Copy previous week actions, one-click clone-as-unassigned-
draft on every shift card, empty-slot draft styling/quick delete/compact
actions, and a publish-all safeguard against accidental Open shifts.

## Phase 1: Foundation, authentication, staff/HR and design shell

**Status:** COMPLETE — Independent Verifier PASS at `cdf4251` on
`factory/phase-1-foundation` (`.pipeline/verify-cdf4251.md`; AC-1..AC-8, AC-33,
AC-34 met; 0 blocking gaps). Docs hygiene follow-up: `37a03e7`.

**Branch:** `factory/phase-1-foundation` (from planning base on `main`)

### Outcome

A runnable, seeded, self-contained Next.js + TypeScript + Tailwind + SQLite
application with one seeded business (**Kestrel Pavilion**), email/password
auth and sessions, manager/employee RBAC, staff/HR management, business
settings (locations/areas), the desktop and mobile Deputy-inspired design
shells, an installable PWA baseline, and the full local gate/test harness.

### Included work

- Scaffold Next.js App Router + TypeScript strict + Tailwind CSS 4 + SQLite
  (`node:sqlite`) + unit test runner (`node --test`) + Playwright E2E config +
  self-hosted fonts + icons + manifest + service-worker registration.
- SQLite schema/migrations, idempotent seed and reset script for the single
  business, locations, areas, users/sessions, staff employment/pay/leave
  records, settings; documented demo credentials.
- Login/logout, scrypt password hashing, server-side sessions, HttpOnly cookie,
  route/API guards, role checks and own-resource authorization, validation
  helpers, consistent error JSON, atomic writes for multi-record operations.
- Staff directory + create/edit/deactivate/reactivate, employee self-profile
  and password change; manager business/locations/areas settings.
- Desktop top-bar shell with flat active tab, left rails and role nav; mobile
  shell with lilac ground, 16px cards and floating pill bottom nav; design
  tokens and typography; login screen; placeholder routes for later modules so
  navigation has no dead ends; keyboard/focus baseline.
- PWA baseline: manifest with standalone display, 192/512/maskable icons,
  `/sw.js` at scope `/` with shell precache/registration; offline caching of
  authenticated schedule/timesheets is deferred to Phase 5.
- `AGENTS.md`, `README.md`, `npm` scripts (`gate`, `test:e2e`, `db:reset`),
  unit/integration + Playwright smoke tests, `.gitignore` hygiene.

### Acceptance criteria covered

AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-33, AC-34.

### Dependencies and risks

- Greenfield acceptance tests must be written before scaffold exists; red-phase
  failures on missing modules/routes are expected and documented by the
  Acceptance Engineer.
- Next.js 16 App Router conventions differ from older Next.js; read the
  installed Next docs before coding.
- SQLite is a local file; use a single server-side connection/transaction
  layer and avoid committing DB files. `node:sqlite` ships with Node 24.
- Font origins must be self-hosted packages to keep offline PWA self-contained.

### Exit criteria

- Seeded manager and employee accounts can log in/log out; inactive users are
  rejected; unauthenticated and cross-role/cross-user requests are refused.
- Manager can create/edit/deactivate staff and edit locations/areas/business
  settings; employee can edit own profile and change password.
- Desktop and mobile shells match the taste tokens and navigation; manifest,
  icons and service worker are served and registered.
- `npm run gate` and `npm run test:e2e` pass on the phase HEAD.

### Validation

- Automated: `npm run gate` (lint, typecheck, unit/integration tests,
  production build), `npm run test:e2e`, `npm run db:reset`.
- Manual: open `/login` and sign in as seeded manager and employee; inspect
  desktop (≥1280px) vs handset (~390px) layouts for taste palette/type/nav; run
  Chromium PWA manifest/installability check; confirm no horizontal overflow.

## Phase 2: Rostering, availability, leave, offers/swaps and schedule notifications

**Status:** COMPLETE — Independent Verifier round-2 PASS at `ae4d949` on
`factory/phase-2-rostering` (`.pipeline/verify-ae4d949.md`; AC-9..AC-18 +
regression met; 0 gaps; 1 verify ⇄ fix round of 3 used).

**Branch:** `factory/phase-2-rostering` (from verified Phase 1 HEAD)

### Outcome

Complete rostering for the single business: managers build and publish a
Week-by-Area schedule, resolve conflicts and open shifts, see availability and
leave; employees view their calendar, manage availability and leave, request
open shifts, offer shifts for coverage and request swaps; approvals update
shifts atomically and send per-user notifications.

### Included work

- SQLite migrations + seed extensions for shifts, open-shift requests,
  availability rules/date blocks, leave requests/balances, offers, swaps and
  notifications.
- Manager Week-by-Area schedule (desktop) and mobile schedule/day list with
  date navigation, location switch, search/filter, area bands, shift states,
  legend and Open shifts section; draft/publish lifecycle; shift create/edit/
  duplicate/delete; validation and conflicts/warnings.
- Employee personal Calendar week view, upcoming shifts, read-only team
  Week-by-Area schedule; mobile weekly grid and day list with status dots.
- Open shifts + employee requests + manager assignment/approval.
- Weekly availability + date-specific unavailability; leave request/approval/
  balance deduction/restore flows and calendar/schedule display.
- Shift offers/coverage and shift swaps (employee create/accept/withdraw,
  manager review dialog comparing slots, atomic swap on approval with conflict
  re-validation).
- Notification generation for schedule/leave/open-shift/offer/swap events,
  bell/popover on desktop and mobile notifications list; unread/read
  persistence and per-user isolation.

### Acceptance criteria covered

AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17, AC-18.

### Dependencies and risks

- Requires Phase 1 seeded staff/locations/areas/auth/RBAC.
- Largest workflow phase; keep domain rules in testable pure/DB modules and
  perform swap/assignment approval in SQLite transactions.
- Timezone-aware date handling in `Australia/Sydney` (including DST boundary
  weeks) must be shared by schedule and payroll.
- Leave balance units are whole days inclusive; half-days are out of scope.

### Exit criteria

- Manager can build, draft, publish, edit and delete a week of shifts; overlap/
  leave hard conflicts and availability warnings behave per AC-11.
- Employee sees only published relevant data, can request/accept offers and
  swaps, and every manager approval produces the correct shift reassignment
  and notifications.
- Availability/leave flows persist, deduct/restore balances, block leave
  conflicts, and render on desktop + mobile without overflow.
- `npm run gate` and `npm run test:e2e` pass on the phase HEAD.

### Validation

- Automated: `npm run gate`, `npm run test:e2e` (manager schedule creation/
  publish/conflict, employee calendar, open shift request/assignment, leave
  lifecycle, offer/swap approval, notification read state).
- Manual: desktop Week-by-Area visual review against the desktop taste;
  handset schedule/day list and swap dialog review; verify draft shifts are
  invisible to employees.

## Phase 3: Time tracking and timesheets

**Status:** COMPLETE — Independent Verifier round-2 PASS at `60eaaf0` on
`factory/phase-3-timesheets` (`.pipeline/verify-60eaaf0.md`; AC-19..AC-23 +
regression AC-1..AC-18, AC-33, AC-34, AC-35 met; 0 gaps; 1 verify ⇄ fix round
used of 3). Round 1 at `95afc56` failed on sub-minute clock-out validation and
overnight entry UI handling; both resolved via RYA-41 → RYA-42 → RYA-43.
Detailed tasks P3-T1–P3-T5 in `TASKS.md`.

**Branch:** `factory/phase-3-timesheets` (from verified Phase 2 HEAD)

### Outcome

Employees clock in and out on scheduled or unscheduled shifts with unpaid
breaks and notes on mobile and desktop; timesheet entries are created with
scheduled vs actual variance; managers review, correct, add manual entries,
approve/reject/bulk-approve/reopen; employees view weekly summaries and edit
own pending/rejected entries; approval metadata is stored and employees are
notified.

### Included work

- SQLite migrations + seed updates for clock sessions, clock breaks and
  timesheet entries; audit fields; handlers for clock in/out and notes.
- Mobile Home clock card (current time, scheduled/unscheduled clock actions,
  elapsed timer, break controls, notes) and desktop equivalent; one active
  clock session enforcement; server timestamps; auto-close active break on
  clock out; payable hours = duration − breaks.
- Timesheet list/review UI for managers: filters (week/date, location,
  employee, status), variance and late/early indicators, inline edit, manual
  entry creation, approve/reject with reason, bulk approve, reopen approved
  (unless included in a finalised pay run), notifications to employees.
- Employee timesheets view: week cards with total hours and Pending/Approved/
  Rejected pills (mobile) and desktop table; edit pending/rejected entries,
  resubmit rejected; approved entries read-only; audit editor/time.
- Unit/integration tests for duration/variance/state-transition rules and E2E
  flows for clock/break/approval/edit flows, desktop + mobile viewports.

### Acceptance criteria covered

AC-19, AC-20, AC-21, AC-22, AC-23.

### Dependencies and risks

- Requires Phase 1 sessions/RBAC/staff and Phase 2 published shifts for
  scheduled clock-in links; unscheduled clock-in only needs location/area.
- Server time (not client clock) is authoritative; tests may need controllable
  clock injection or tolerant assertions.
- Approved entries included in a draft pay run are not yet locked; only
  finalised pay runs (Phase 4) make them immutable — Phase 3 enforces the
  non-finalised reopen rule and Phase 4 finalises locking.
- Rejected-entry editing loop must not bypass audit history.

### Exit criteria

- Clock in/out and breaks produce correct pending entries and payable hours;
  double active clock-in refused; offline write attempt rejected.
- Manager review transitions (pending → approved/rejected → pending reopen,
  bulk approve, manual entry) persist with metadata and notify employees.
- Employee views/edit rights match AC-22/AC-23 and are enforced server-side.
- `npm run gate` and `npm run test:e2e` pass on the phase HEAD.

### Validation

- Automated: `npm run gate`, `npm run test:e2e` (mobile clock in/break/out,
  manager approve/reject/bulk/reopen, manual entry, employee weekly summary and
  pending edit, authorization checks).
- Manual: mobile Home clock card visual/UX check against mobile taste; verify
  variance display on a scheduled vs unscheduled entry.

## Phase 4: Australia payroll-ready payroll

**Status:** COMPLETE — Independent Verifier PASS at `d72d051` on
`factory/phase-4-payroll` (`.pipeline/verify-d72d051.md`; AC-24..AC-28 +
regression AC-1..AC-23, AC-33, AC-34, AC-35 met; 0 gaps; 0 verify ⇄ fix rounds
used of 3). Board-authorized acceptance correction `d72d051` aligned three
contradictory test expectations only; verifier confirmed them spec-correct.
Detailed tasks P4-T1–P4-T5 in `TASKS.md`.

**Branch:** `factory/phase-4-payroll` (from verified Phase 3 HEAD)

### Outcome

Managers configure payroll rules/public holidays, build draft pay runs from
approved timesheets, add allowances/deductions, review computed ordinary/
overtime/penalty earnings, superannuation and PAYG estimate, finalise immutable
pay runs with locked timesheets, view/download payslips and export CSV;
employees view only their own payslips and receive issuance notifications.

### Included work

- SQLite migrations + seed for pay settings, public holidays, tax brackets,
  pay runs, payslip snapshots/lines, adjustments and timestamps' pay-run link.
- Pure calculation modules (minutes/day-splitting in Australia/Sydney,
  day-type classification, ordinary/overtime split, cent rounding, super, PAYG
  estimate from seeded brackets, adjustments) with golden-vector unit tests
  (AC-25/AC-26 examples plus overnight/DST edge cases).
- Manager Payroll section: settings + public holiday CRUD; pay-run builder
  with date range, draft preview grouped per employee, adjustment lines,
  recalculate, delete draft, finalise (transactional), run history, payslip
  detail and CSV export; immutable finalised runs and timesheet locking.
- Employee payslips list/detail (own only) and issuance notifications; payslip
  printing-friendly layout responsive on mobile/desktop.
- E2E coverage: settings/holidays, approved-timesheet inclusion, calculation
  spot-checks, adjustments, finalise/lock/immutability, duplicate-period
  protection, payslip access control, CSV contents and auth.

### Acceptance criteria covered

AC-24, AC-25, AC-26, AC-27, AC-28.

### Dependencies and risks

- Requires Phase 3 approved timesheets + audit states and Phase 1 staff pay
  rates.
- Monetary rounding and timezone/day-split rules must be deterministic and
  covered by golden vectors; store cents/minutes as integers, avoid floats in
  persisted values.
- PAYG/super are explicitly **estimates**, not statutory payroll; UI must label
  this and exclude STP/payments.
- Finalising pay runs must be atomic and idempotent against double submission.

### Exit criteria

- Golden-vector calculation tests pass; pay run preview matches manual
  expected values for ordinary, overtime, Saturday, Sunday, public holiday,
  allowances, deductions, super and PAYG estimate.
- Finalised pay runs freeze snapshots, lock included timesheets, prevent
  duplicate inclusion/edit/delete, and only allow own-payslip access to
  employees.
- CSV export values and columns match the contract and preserve cents.
- `npm run gate` and `npm run test:e2e` pass on the phase HEAD.

### Validation

- Automated: `npm run gate`, `npm run test:e2e` (payroll settings, pay run
  draft/finalise, locking/immutability, payslips, CSV, employee RBAC,
  notifications).
- Manual: review a seeded week's payslip arithmetic against the SPEC formulas;
  check payslip layout on handset and desktop; open exported CSV and verify
  values.

## Phase 5: Team messaging, news feed, offline PWA, dashboard and accessibility polish

**Status:** COMPLETE — Independent Verifier PASS at `f78f9a8` on
`factory/phase-5-team-offline-polish` (`.pipeline/verify-f78f9a8.md`;
AC-29..AC-32, AC-35 + regression AC-1..AC-28, AC-33, AC-34 met; 0 gaps; 0
verify ⇄ fix rounds used of 3). Detailed tasks P5-T1–P5-T5 in `TASKS.md`.

**Branch:** `factory/phase-5-team-offline-polish` (from verified Phase 4 HEAD)

### Outcome

The team surface (news feed + channels/DMs with unread/filter behavior), the
role-aware dashboard, offline read-only schedule/timesheet caching with
online-only writes and per-user cache isolation, accessibility hardening, and
final end-to-end regression/release readiness for all AC-1–AC-35.

### Included work

- SQLite migrations + seed for news posts, channels, channel members, DMs/
  conversations, messages and per-user read markers; manager channel creation.
- News feed UI (desktop Team page/mobile Team tab) with manager create/edit/
  delete; seeded welcome post.
- Messaging UI: conversation list with last message/time/unread and All/
  Unread/Direct/Channels filter chips; thread view; composer; DM creation with
  active users; unread reset on open; participant authorization on every read/
  write; responsive desktop two-pane and mobile stack.
- Role-aware manager and employee dashboards/Home with today's counts,
  pending approvals, scheduled hours/labour cost, quick links, and mobile
  clock/upcoming shifts.
- Service worker upgrade for network-first caching of authenticated schedule/
  timesheet GET data, offline indicator/banner, read-only offline views, write
  blocking with online-only message, per-user cache namespacing + clear on
  logout, precache shell; verify offline behavior in Playwright production
  build context.
- Accessibility pass: labels, focus-visible, dialog focus/Escape/backdrop,
  reduced-motion, non-colour status cues, touch target sizes; automated
  accessibility-name/keyboard checks on main flows.
- Final docs (`README.md` demo walkthrough, offline/PWA behavior, payroll
  disclaimers), full regression run, and Independent Verifier assessment-only
  PR-readiness review on the final HEAD.

### Acceptance criteria covered

AC-29, AC-30, AC-31, AC-32, AC-35; final regression of AC-1–AC-34 already
verified in earlier phases.

### Dependencies and risks

- Requires all previous phases verified; phases 2–4 already write notification
  records so the bell/popover from Phase 2 is extended rather than rebuilt.
- Service worker caching can serve stale HTML in dev; guard dev mode and test
  production build, clear caches on logout and on version bump.
- Messaging is not real-time; define refresh-on-navigation/poll-free behavior
  and document it.
- Scope discipline: no deeper HR, tasks, AI, push notifications or realtime
  chat in this phase.

### Exit criteria

- Manager posts/edits/deletes news; employees see it; channels/DMs send and
  persist with correct unread counts/filters and strict participant checks.
- Dashboard counts/costs match seeded and live data.
- Offline Playwright flow shows cached schedule/timesheets read-only with
  offline indicator; write attempts fail cleanly; user caches cleared on logout.
- Full `npm run gate` + `npm run test:e2e` green; accessibility checks pass;
  final PR-readiness assessment presented to the Board without pushing/merging.

### Validation

- Automated: `npm run gate`, `npm run test:e2e` (news CRUD, messaging/unread/
  filter/authorization, dashboards, offline cache/isolation/write-blocking,
  accessibility/keyboard checks, full regression).
- Manual: install PWA in Chromium/phone browser, load schedule/timesheets
  online, go offline and verify read-only caching + online-only writes; visual
  review of Team/Home on desktop and handset; confirm no secrets/untracked junk.

## Phase 7: Cloudflare Workers + D1 hosting, clean production bootstrap and automated deployment

**Status:** COMPLETE (implementation independently verified) — Independent Verifier round-2 PASS at `0d8b002` on `factory/phase-7-cloudflare-hosting` (`.pipeline/verify-0d8b002.md`; AC-36..AC-39 + regression AC-1..AC-35 met; 0 gaps; 1 verify ⇄ fix round used of 3). Board hosting decisions answered 2026-12-25; planning docs updated, phase branch created from merged `origin/main` (`ba9c801`). Round-1 findings at `d61fdd8` (deploy ISR preflight false positive; non-atomic remote D1 `batch`) were fixed at `137a451`/`0d8b002` and confirmed resolved. PR-readiness PASS at `eaecb86`; **release completed 2026-12-26** — live at `https://digipark.digipark.workers.dev`. A deploy-surfaced live smoke propagation race and a production `/login` demo-credentials hint were fixed at `2d9fe72` on `factory/phase-7-release-fixes`, independently verified PASS (RYA-61, `.pipeline/verify-2d9fe72.md`), merged to `main`, and auto-deployed green via GitHub Actions run `51800729538` (gate → remote D1 migrations → Worker build/deploy `digipark` → `smoke:live`); live health/login/PWA/auth/persistence checks passed. Manual handset/desktop smoke remains a human follow-up.

**Branch:** `factory/phase-7-cloudflare-hosting` (from merged `origin/main`
`ba9c801`)

### Outcome

The same harbourline app (all AC-1..AC-35 behaviour preserved) persists to
Cloudflare D1 through an async portable data layer, builds/runs on Cloudflare
Workers via vinext, starts with a clean production database and a private
manager account (no demo seed/passwords), and deploys automatically through
GitHub Actions (gate → D1 migrations → Worker build/deploy → smoke check) to
the `digipark` Worker on Cloudflare Workers Free (`*.workers.dev`) after an
independent verifier PASS, with a documented rollback/secret/bootstrap
runbook.

### Included work

- Portable async SQL data layer: `SqlDatabase`-style interface + Node
  `node:sqlite` local adapter preserving `DATABASE_PATH`/`db:reset`/existing
  tests, and Cloudflare D1 adapter (`env.DB`) with `batch`-based atomic writes;
  migrate all stores/session/auth/seed and route/page call sites to await it;
  D1-compatible schema migration files; transaction/batch integrity for
  existing multi-record operations.
- vinext Cloudflare build/config (`vite.config.ts`,
  `cloudflare.config.ts`, D1 binding `DB`, Worker name `digipark`, generated
  types gitignored, no secrets), dual scripts (`build` for local Next.js plus
  `build:worker`/local Worker preview) and Worker runtime wiring that excludes
  `node:sqlite`/`node:fs` from the Worker path.
- Production bootstrap + health: `db:reset`/demo seed stays local-only;
  production applies migrations and creates exactly one private manager account
  from secrets/env via idempotent one-time bootstrap (no `demo1234` in
  production); unauthenticated `/api/health` verifies D1.
- CI/CD: `.github/workflows/deploy.yml` on push to `main` and
  `workflow_dispatch` running gate, D1 migrations, vinext build/deploy to
  Workers Free using `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` secrets
  (provided by Factory Lead after connection/token setup) and smoke-checking
  `/api/health`/`/login`; deploy fails closed; rollback/redeploy instructions.
- Docs/tests: README + AGENTS.md updated (local vs production modes, commands,
  secrets, bootstrap, deploy/rollback runbook); Phase 7 acceptance contract +
  automated tests (data-layer parity/atomicity, Worker build/local preview
  smoke, bootstrap/health, workflow/config validation, full regression).

### Acceptance criteria covered

AC-36, AC-37, AC-38, AC-39; regression of AC-1..AC-35 on the local Next.js
path and Worker smoke coverage of core routes/auth/PWA/API.

### Dependencies and risks

- Requires verified AC-1..AC-35 baseline at merged `main` `ba9c801`.
- `node:sqlite` is a non-functional stub on Workers and `node:fs` is
  per-request memory; no persistence path may rely on them under Workers.
- Migrating synchronous stores/routes to async touches ~200 call sites and
  every route/page; regressions are likely unless existing tests remain green
  and new data-layer tests cover transaction/rollback semantics.
- D1 has no interactive transactions; multi-record writes must use atomic
  `batch` or equivalent and detect conflicts without partial writes.
- Cloudflare account connection/API token is not yet available; local phase
  work/build tests must not require Cloudflare credentials. Live provisioning
  and deployment are blocked until the connection/secret is supplied by the
  Board, and hostname is the Worker `digipark` under the account's
  `*.workers.dev` subdomain (exact URL confirmed after connection).
- Workers Free plan limits: D1 500 MB, 7-day backups, no paid observability;
  production starts fresh (no local `data/harbourline.db` migration).

### Exit criteria

- All server persistence uses the async interface; local `db:reset`, `gate`
  and `test:e2e` pass with AC-1..AC-35 intact; Worker build and local Worker
  preview pass against local D1 without `node:sqlite` on the Worker path.
- Production D1 migration + private manager bootstrap + `/api/health` work
  without demo credentials; secrets never appear in repo/comments/logs.
- GitHub Actions deploy workflow is valid, gated, secret-driven and documented
  with rollback/bootstrap instructions.
- Independent Verifier PASS on the phase HEAD; then Factory Lead provisions
  Cloudflare D1/Workers (once connected), configures GitHub secrets, pushes,
  watches the first live deploy and smoke-tests the workers.dev URL.

### Validation

- Automated: `npm run db:reset`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; local Worker preview smoke (health, login, key APIs,
  PWA assets, D1 persistence/restart); `git diff --check`; `git status --short`.
- Manual/post-provisioning: apply D1 migrations, bootstrap private manager,
  configure GitHub Actions secrets, verify push-to-main deploy, smoke-test
  `/api/health` + `/login` + authenticated manager login on the live
  `workers.dev` URL, confirm no demo accounts, record rollback command.

## Phase 8: Employee Home clock card refinement (RYA-62)

**Status:** COMPLETE (implementation independently verified) — Independent
Verifier PASS at `8a99565` (`.pipeline/verify-8a99565.md`; AC-40, AC-41 +
regression AC-1..AC-39 met; 0 open findings; 0 verify ⇄ fix rounds used of 3).
Board clarification answers received 2026-12-26 via Paperclip interaction
`0acebcf9-3a81-402f-a59a-049ceebae820` (recorded in `ANSWERS.md` Q-012).
Planning `bd4d9c4`, acceptance `e1c6a91`, implementation `8a99565`; RYA-63 →
RYA-64 → RYA-65 done. Docs PASS record `035b0e5` merged/pushed to `main`;
GitHub Actions run `51860618677` green; live at
`https://digipark.digipark.workers.dev` (health/login/PWA/new Phase 8 chunk
smoke checks passed). Manual handset/desktop visual review remains a human
follow-up.

**Branch:** `factory/phase-8-home-clock-card` (from `main` `c952be1`)

### Outcome

The employee Home tab clock card is simplified on both mobile and desktop:
with a published shift scheduled today it shows only the earliest-starting
shift's assigned role/position and time interval (`{areaName}, {start} – {end}`)
plus the existing `Clock in` button and clocks into that shift automatically;
with no scheduled shift today it shows `No scheduled shifts` above the existing
`Start unscheduled shift` button, which reveals the Clock location/area form on
tap. The scheduled/unscheduled toggle, the `Today's shift` dropdown and all
clock-notes UI are removed from the employee clock card, while manager Home
keeps its existing clock card and backend clock-notes storage/APIs remain
intact. After independent verification PASS the change is merged/pushed to
`main` and deployed to Cloudflare production through the approved GitHub
Actions pipeline.

### Included work

- Employee-only clock card variant/wiring in `src/app/(app)/home/page.tsx` and
  `src/components/ClockCard.tsx` (or equivalent) so manager Home stays
  unchanged.
- Scheduled-today UI: earliest-starting published assigned shift rendered as
  `{areaName}, {start} – {end}` using `formatTime12h`, `Clock in` auto-uses
  that shift, no mode radios/toggle, no `Today's shift` select, no
  `Start unscheduled shift` CTA, no countdown/chevron/menu/`Start shift`
  rename.
- Unscheduled flow: `No scheduled shifts` above `Start unscheduled shift`;
  location/area selects and `Clock in` hidden until the CTA is activated;
  activated form requires both selects and clocks in unscheduled with no
  notes payload.
- Remove pre-clock-in and active-session clock-notes UI (`Clock notes` fields
  and `Save notes`) from the employee card while keeping active elapsed/break/
  `Clock out` controls and all backend notes APIs/timesheet notes unchanged.
- Styling for both breakpoints with accessible labels, ≥40px mobile touch
  targets, no horizontal overflow; keep offline `role="alert"` no-queue write
  behavior.
- Tests/docs: Phase 8 acceptance contract, updated existing E2E specs that
  asserted the superseded employee UI, new Phase 8 E2E coverage for mobile +
  desktop + manager preservation + multiple-shift earliest selection +
  unscheduled reveal + note-free active session; planning/answer docs.

### Acceptance criteria covered

AC-40, AC-41; regression of AC-1..AC-39 (existing API-level clock/notes tests
retained).

### Dependencies and risks

- `ClockCard` is shared by employee and manager Home; the change must be
  scoped to employee Home only so manager Home remains unchanged.
- Existing E2E tests `e2e/15-clock.spec.ts`, `18-phase3-rbac.spec.ts`,
  `27-offline.spec.ts`, `28-accessibility.spec.ts` and
  `29-deputy-ui-ux.spec.ts` include assertions on the superseded employee
  clock UI and must be updated to the AC-40 contract without weakening
  API-level coverage.
- Release is gated on Independent Verifier PASS through the approved
  push-to-`main` → GitHub Actions gate/migrate/build/deploy/smoke pipeline.

### Exit criteria

- Employee Home mobile and desktop satisfy AC-40/AC-41; manager Home clock
  card unchanged; backend notes API/tests unchanged; `npm run gate` and
  `npm run test:e2e` pass; Independent Verifier PASS at the phase HEAD.
- Merge/push the verified phase HEAD to `main`; GitHub Actions deploy run
  succeeds; live production `/api/health` and `/login` smoke checks pass.

### Validation

- Automated: `npm run db:reset`; `npm run gate`; `npm run test:e2e`; targeted
  Phase 8 Playwright spec; `git diff --check`; `git status --short`.
- Release: GitHub Actions run on `main` (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`) green, plus live smoke check against
  `https://digipark.digipark.workers.dev`.

## Phase 9: Manager mobile Deputy shell, Home and shared tabs (RYA-66)

**Status:** COMPLETE (implementation independently verified) — Independent
Verifier PASS at `c1f00fe` (verify round 2; `.pipeline/verify-c1f00fe.md`;
AC-42, AC-43, AC-44 + cumulative AC-46 and regression AC-1..AC-41 met; 0 open
findings; 1 verify ⇄ fix round used of 3). Board approved the Zone 1 plan on
2026-12-26 via interaction `9197c55d-6d3d-422c-8017-36b661fe77c0`; clarification
answers are recorded in `ANSWERS.md` Q-013. Planning `20da034`, acceptance
`401928a` (+ corrections `43f7817`, `ea1f902`), implementation `27443c5`,
fix round 1 `c1f00fe`; execution chain RYA-67 → RYA-68 (RYA-70) → RYA-69 FAIL →
RYA-71 → RYA-72 → RYA-73 PASS. Docs PASS record `61c4580` merged/pushed to
`main`; GitHub Actions run `51953541798` green (gate → migrations →
build/deploy `digipark` → `smoke:live`); live at
`https://digipark.digipark.workers.dev` (health/login/PWA/live smoke checks
passed). Manual handset/desktop visual review remains a human follow-up.

**Branch:** `factory/phase-9-manager-mobile-shell` (from `main` `ec14cb9` +
the RYA-66 planning commit)

### Outcome

At mobile viewports (≤767px, verified at 390×844) manager accounts get the
same Deputy mobile experience as employees: the Deputy top app bar, account
drawer (including manager options) and four-tab floating pill navigation
(Home, Team, Schedule, Timesheets); working Preferences / dark theme / Snow /
Lights preferences; a Deputy Home with the same simplified note-free clock
card as employees and manager dashboard content restyled into Deputy cards and
link rows; and Deputy-styled manager Schedule, Timesheets, Team and Shift
details. Manager desktop pages and every employee flow remain unchanged.

### Included work

- Widen the mobile Deputy design-system scope in `src/app/globals.css`
  (currently `.hl-app--employee` inside `@media (max-width: 767px)`) to
  manager accounts as well (e.g. `.hl-app--employee, .hl-app--manager` or a
  shared scope class) plus the `body:has(...)` canvas rule; keep every Deputy
  rule inside the mobile media block so desktop manager is untouched.
- `src/components/AppShell.tsx`: render the Deputy topbar, drawer and pill nav
  for manager mobile; manager route titles and context actions (Schedule
  today/view toggle/menu, Timesheets `+`, Team `+`, Profile save, Availability
  add); manager account-drawer options (Profile header, Preferences, Payroll,
  Staff, Settings, Leave, Availability, Calendar, Log out, business pill);
  preserve the desktop header/menu and the existing employee drawer.
- `src/app/(app)/home/page.tsx`: manager mobile Deputy Home preserving
  `data-testid="manager-dashboard"` and existing dashboard test hooks/values
  (today counts, week scheduled hours/labour cost/published shifts, pending
  approvals, quick links), upcoming shifts + Shift shortcuts, Deputy link
  cards (Pay/Payroll, Time off/Leave + Availability, Staff, Settings,
  Tasks/Timesheets), `DeputyFestive`, and the AC-40 simplified clock card
  (`EmployeeClockCard` or equivalent) on mobile only; desktop manager Home
  keeps the legacy `ClockCard` layout/content.
- `PreferencesClient` / `useDeputyPreferences`: Deputy-styled Preferences for
  manager mobile with the same persisted preference storage
  (`harbourline.deputy.preferences.v1`); dark canvas and festive overlays
  apply to `.hl-app--manager` on mobile.
- `src/components/ScheduleClient.tsx`: manager mobile uses the Deputy schedule
  UI (date stepper, month calendar picker, area-banded day list, week grid
  toggled from the topbar) with all manager actions preserved (Add shift,
  edit/duplicate/delete shift, draft/publish, publish all drafts, open shifts
  with requests and assign/approve, warnings, location filter/search, and a
  manager Edit/manage path from shift rows).
- `src/components/ManagerTimesheetsClient.tsx`: Deputy mobile cards, status
  pills and dialogs for manager review (approve, bulk approve, reject with
  reason, edit, add manual entry, reopen); topbar `+` opens the add
  manual-entry dialog (wire `harbourline:timesheets-new` or equivalent);
  preserve existing accessible names/test hooks.
- `src/components/TeamClient.tsx`: manager mobile Deputy team hub with news
  authoring (topbar `+`/FAB opens new announcement) and messaging controls
  (filter chips, conversation list, thread overlay with back, send, new DM).
- `src/app/(app)/shifts/[id]/page.tsx` (+ `ShiftDetailActions` or manager edit
  hook): Deputy shift details for managers with back control and a
  manager-only Edit action; employee actions remain unchanged.
- Tests/docs: Phase 9 E2E spec (e.g. `e2e/32-phase9-manager-mobile.spec.ts`)
  covering AC-42..AC-44 at 390×844 + desktop regression; update the superseded
  manager-mobile assertions in `e2e/06-mobile-shell.spec.ts` (AC-7) and the
  mobile case of `e2e/31-phase8-home-clock-card.spec.ts` (AC-41) to the new
  contract without weakening employee or desktop manager coverage; README /
  planning docs.

### Acceptance criteria covered

AC-42, AC-43, AC-44; regression of AC-1..AC-41 (AC-46 desktop/employee
preservation applies cumulatively).

### Dependencies and risks

- 443 `.hl-app--employee` selectors in `src/app/globals.css` live inside the
  mobile media block; broadening must not leak Deputy styles into desktop
  manager pages.
- Shared components (`AppShell`, `ClockCard`/`EmployeeClockCard`,
  `ScheduleClient`, `TeamClient`) serve both roles and both breakpoints;
  manager Deputy changes must be gated to mobile so existing manager desktop
  tests stay green.
- `e2e/06-mobile-shell.spec.ts` (AC-7 legacy mobile shell) and the mobile case
  of `e2e/31-phase8-home-clock-card.spec.ts` (AC-41 manager legacy clock card)
  assert the superseded manager-mobile legacy UI; acceptance updates them per
  AC-46 while keeping employee and desktop manager cases intact.
- `ManagerTimesheetsClient` currently has no `harbourline:timesheets-new`
  listener; wire it (or an equivalent visible manual-entry action) for the
  topbar `+`.
- Release is gated on Independent Verifier PASS through the approved
  push-to-`main` → GitHub Actions gate/migrate/build/deploy/smoke pipeline.

### Exit criteria

- Manager mobile satisfies AC-42..AC-44 at 390×844; desktop manager and all
  employee flows unchanged; `npm run db:reset`, `npm run gate`,
  `npm run test:e2e`, `git diff --check` pass; Independent Verifier PASS at the
  phase HEAD.
- Merge/push verified HEAD to `main`; GitHub Actions deploy run succeeds; live
  production `/api/health`, `/login` and manager-mobile smoke checks pass.

### Validation

- Automated: `npm run db:reset`; `npm run gate`; `npm run test:e2e`; targeted
  Phase 9 Playwright spec; `git diff --check`; `git status --short`.
- Release: GitHub Actions run on `main` (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`) green, plus live smoke check against
  `https://digipark.digipark.workers.dev`.

## Phase 10: Manager mobile management routes and regression (RYA-66)

**Status:** COMPLETE (implementation independently verified) — Independent
Verifier PASS at `e4bf96b` (verify round 1; `.pipeline/verify-e4bf96b.md`;
AC-45 and AC-46 + cumulative regression AC-1..AC-44 met; 0 open blocking
findings; 3 non-blocking advisories A1–A3; 0 verify ⇄ fix rounds used of 3).
PR-readiness: merge-ready from independent verification evidence at `e4bf96b`.
Acceptance contract + red tests `ed8151a`, implementation `79437a5` (13 files,
+544/-27), authorized super arithmetic correction `e4bf96b`; execution chain
RYA-74 → RYA-75 → RYA-76 PASS (Phase 10 is the second and final phase of the
approved RYA-66 plan, so RYA-66 closes with this phase). Docs PASS record
`293e3c4` merged/pushed to `main`; GitHub Actions run `51969303773` green
(gate → remote D1 migrations → build/deploy `digipark` → `smoke check
digipark`); standalone `smoke:live` passed at
`https://digipark.digipark.workers.dev` and live health/login/redirect/PWA
checks passed. Manual handset/desktop visual validation remains a human
follow-up.

**Branch:** `factory/phase-10-manager-mobile-admin` (from Phase 9
verified/merged HEAD)

### Outcome

Every remaining manager-accessible mobile route uses the Deputy mobile design
while preserving manager functionality: Payroll workspace and payslip detail,
Staff, Settings, Leave review, Availability, Calendar, Notifications, Profile,
Upcoming/Available. Full regression confirms desktop manager and employee
experiences are unchanged and manager mobile has no legacy shell, unstyled
screens, horizontal overflow or sub-40px primary touch targets at 390×844.

### Included work

- `PayrollManagerClient` / `PayslipDetailView`: Deputy cards, sections, pills,
  buttons and dialogs for pay rules/settings, public holidays, pay-run list and
  draft/detail view, adjustments, recalculate, finalise, CSV export and view
  payslip; dialogs fit 390px; ≥40px primary touch targets; existing accessible
  names/test hooks preserved.
- `StaffClient`: Deputy mobile staff directory/search/filter, add/edit staff
  forms/dialogs and deactivate/reactivate, usable at 390px.
- `SettingsClient`: Deputy mobile business settings, locations and areas
  management at 390px.
- `LeaveClient`: manager mobile Deputy leave review (approve/reject-with-note,
  status pills); employee `DeputyLeave` remains employee-only.
- `AvailabilityClient` (manager mobile Deputy-styled; employee
  `DeputyAvailability` unchanged), `CalendarClient` (Deputy mobile styling),
  `NotificationsClient`, `ProfileClient` (topbar save + styled confirmation
  dialog), and the `/upcoming` / `/available` subpages for managers.
- Tests/docs: Phase 10 E2E spec (e.g. `e2e/33-phase10-manager-mobile-admin.spec.ts`)
  covering AC-45 plus cumulative AC-46 regression; update any manager-mobile
  legacy assertions found while converting `e2e/22-payroll-ui.spec.ts`,
  `e2e/17-manager-timesheets.spec.ts`, `e2e/03-staff.spec.ts`,
  `e2e/04-settings.spec.ts`, `e2e/28-accessibility.spec.ts` without weakening
  coverage; README/planning docs; assessment-only PR-readiness on the Phase 10
  HEAD.

### Acceptance criteria covered

AC-45, AC-46; cumulative regression of AC-1..AC-44.

### Dependencies and risks

- Phase 10 builds on the Phase 9 shell/CSS scope; do not start until Phase 9
  reaches verified PASS and is merged.
- Payroll, Staff, Settings and Timesheets screens contain dense forms/tables;
  conversions must keep existing accessible names/testids and keep dialogs
  usable inside 390px.
- HR/payroll/API semantics stay unchanged: no server routes, schema, seed or
  RBAC changes are planned.
- Existing mobile manager flows in `e2e/22-payroll-ui.spec.ts`,
  `e2e/17-manager-timesheets.spec.ts` and role page-load checks must remain
  green after restyling.

### Exit criteria

- AC-45 and AC-46 satisfied; `npm run db:reset`, `npm run gate`,
  `npm run test:e2e`, `git diff --check` pass; Independent Verifier PASS at the
  Phase 10 HEAD and PR-readiness PASS; no verify ⇄ fix round exceeds the
  max-3 cap.
- Merge/push verified HEAD to `main`; GitHub Actions deploy run succeeds; live
  production smoke checks pass; manual handset visual review remains a human
  follow-up.

### Validation

- Automated: `npm run db:reset`; `npm run gate`; `npm run test:e2e`; targeted
  Phase 10 Playwright spec; `git diff --check`; `git status --short`.
- Release: GitHub Actions run on `main` (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`) green, plus live smoke check against
  `https://digipark.digipark.workers.dev`.

## Phase 11: Production staff onboarding and confirmed self-service account changes (RYA-78)

**Status:** COMPLETE (implementation independently verified) — Independent
Verifier PASS at `0341502` (verify round 1; `.pipeline/verify-0341502.md`;
AC-47, AC-48, AC-49 and AC-50 + cumulative regression AC-1..AC-46 met; 0 open
blocking/material findings; 4 non-blocking advisories A1–A4; 0 verify ⇄ fix
rounds used of 3). PR-readiness: merge-ready from independent verification
evidence at `0341502`. Board approved the Zone 1 plan via interaction
`316fe96e-0f2c-45c7-968a-53652c00f723` (clarification answers recorded in
`ANSWERS.md` Q-014, interaction `91643816-76db-4226-b3b3-a5ead65b1c0d`).
Acceptance contract + red tests `1652466`, implementation `f541211` (29
tracked files, +4047/-108), approved test-only assertion-order correction
`0341502`; execution chain RYA-79 → RYA-80 → RYA-81 PASS. Docs PASS record
`20b2e12` merged/pushed to `main`; GitHub Actions run `52113420458` green
(gate → remote D1 migrations → build/deploy `digipark` → `smoke check
digipark`); one-time production D1 provisioning completed (`npm run
provision:staff -- --remote`, exit 0: 24 accounts — 5 managers / 19
employees, 22 created, 2 reused; second run refused with zero changes);
read-only D1 verification confirmed exact 24 active accounts/profiles,
`manager01@` replaced by `digipark@digipark.com.au`, RYAN preserved, all
pre-provisioning sessions revoked; live `https://digipark.digipark.workers.dev`
health/login/PWA, manager `digipark@` + employee `elle@` `Demo1234` sign-in
and `/profile` confirmation/cancel/confirm email/password round-trip checks
passed. Remaining human follow-up: subjective handset/desktop visual,
keyboard and screen-reader review.

**Branch:** `factory/phase-11-account-onboarding-profile-changes` (from
`main` `f7748c4` + the RYA-78 planning commit)

### Outcome

The 24 Board-confirmed named `@digipark.com.au` staff accounts exist in the
live Cloudflare D1 `harbourline` database with the exact Manager/Employee
roles, first-name lowercase emails, name splits, safe placeholder profiles
and Board-chosen initial password `Demo1234` — reusing the existing
`manager01@` row as DigiPark (`digipark@digipark.com.au`) and the existing
`ryan@` row as RYAN, for 24 production users total. Normal Staff creation now
defaults new accounts to `Demo1234`, and single-word staff (blank last name)
render and edit cleanly everywhere. Employees and managers can change their
own password and the local part of their sign-in email (`@digipark.com.au`
fixed) from `/profile`; both require current password + an explicit in-app
confirmation dialog, and a successful change revokes every session on all
devices, clears the cookie and redirects to `/login` to sign in again with the
new details.

### Included work

- **`/profile` UI (`src/components/ProfileClient.tsx`)**: clearly labelled
  Change password and Change sign-in email sections on mobile and desktop;
  email local-part input with fixed visible `@digipark.com.au` suffix; explicit
  confirmation dialogs for password and email changes (Cancel makes no
  request/mutation); after success redirect to `/login`; accessible labels,
  ≥40px mobile targets, no horizontal overflow; preserve preferred name/phone
  edit and existing AC-45 Deputy mobile styling.
- **Profile APIs/store**: new `POST /api/profile/email` (own account only;
  current-password verification; strict `@digipark.com.au` suffix, valid
  local part, trim/lowercase, case-insensitive uniqueness 409; unknown fields
  400; no secret leakage). Update `POST /api/profile/password` (current
  password, ≥8-char new password, validation/error hygiene). Both update the
  credential and revoke all sessions for the user in one atomic DB batch and
  clear the `harbourline_session` cookie; keep preferred name/phone profile
  edits non-signing-out. Ensure `updatePasswordHash`/email update and session
  revocation use the portable async SQL layer and work on D1.
- **Staff defaults and names**: change `DEFAULT_STAFF_PASSWORD` to exact
  `Demo1234` (capital D; keep local seed `demo1234` unchanged). Allow blank or
  omitted `lastName` as `""` on staff create/update APIs while retaining
  non-empty `firstName` and all other validation/RBAC; make all name displays
  trim cleanly (`ProfileClient`, `StaffClient`, shared schedule/timesheet/team/
  notification views where needed) and allow editing/saving single-word staff
  without a surname.
- **Production provisioning tooling**: add deterministic manifest/module + CLI
  (`src/lib/provision-staff.ts`, `scripts/provision-staff.ts`, npm script
  `provision:staff -- --local|--remote`) encoding the 24 RYA-78 accounts and
  exact roles/defaults; preflight validates Kestrel Pavilion baseline
  business/locations/areas and expected existing `manager01@`/`ryan@` rows;
  applies all updates/inserts/session revocations in one atomic batch; reuses
  manager01 as DigiPark (`digipark@`, profile name DigiPark, existing
  employment fields preserved) and ryan@ as RYAN (existing profile preserved);
  creates the other 22 with firstname lowercase emails, split names (blank
  last for single-word), manager placeholders (full-time, Kestrel Pavilion,
  Floor Lead, 0 rate, 20/10 leave, start 2026-12-27) and employee placeholders
  (casual, Kestrel Pavilion, Reception, 0 rate, 0/0 leave, start 2026-12-27),
  password `Demo1234` as distinct salted scrypt hashes; refuses re-runs or
  conflicting pre-existing target emails without changing rows; never imports
  the seed, never prints plaintext/hashes/tokens/credentials; remote mode
  requires `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` and fails closed.
- **Docs**: update `SPEC.md` (AC-47–AC-50), `ROADMAP.md`, `TASKS.md`,
  `ANSWERS.md` Q-014, `MAP.md`; update `README.md` (profile email/password
  change + confirmation + all-session sign-out, fixed domain, blank last names,
  `Demo1234` Staff default and seed `demo1234`, provisioning command) and
  `docs/CLOUDFLARE_DEPLOYMENT.md` (one-time remote staff provisioning runbook,
  atomic/refusal and secret-handling rules, Board-approved `Demo1234`
  onboarding exception while production still never runs demo seed/lowercase
  `demo1234` demo accounts); document commands in `AGENTS.md` as appropriate.
  Never commit tokens, account IDs or password hashes.
- **Tests and superseded assertions**: add new Node acceptance tests for the
  provisioning manifest/module (simulated production baseline, atomic rollback,
  second-run refusal, secret-free output, remote env requirement), profile
  email/password validation and session revocation helpers; add new Playwright
  coverage for `/profile` confirmation/cancel/confirm + sign-out/relogin with
  new email/password on desktop and mobile, email domain/validation/uniqueness
  feedback, blank-last-name display/edit, new Staff default `Demo1234` login
  and E2E regression. Update superseded assertions without weakening coverage:
  password-change tests (`e2e/03-staff.spec.ts`,
  `e2e/33-phase10-manager-mobile-admin.spec.ts` AC-45 profile case) for
  confirmation + all-session sign-out/redirect; newly created staff logins
  (`e2e/25-team-messaging.spec.ts` and any helpers/tests) from lowercase
  `demo1234` to `Demo1234`; blank-last-name validation
  (`e2e/03-staff.spec.ts`); docs-policy tests
  (`tests/acceptance/ac-38-bootstrap-health.test.mjs`,
  `tests/acceptance/ac-39-cicd.test.mjs`) for the Board exception while
  preserving no-seed/no-lowercase-`demo1234` production assertions.

### Acceptance criteria covered

AC-47, AC-48, AC-49, AC-50; cumulative regression of AC-1–AC-46 (existing
profile/name/phone, RBAC, auth/session, PWA, desktop manager, employee mobile
and manager mobile Deputy behavior preserved).

### Dependencies and risks

- Production D1 is live and currently has exactly 2 users
  (`manager01@digipark.com.au`, `ryan@digipark.com.au`) plus 10 sessions;
  remote provisioning must be run only after verifier PASS and deploy, and
  must never print secrets or leave a partial batch. If remote production
  state has drifted from that baseline, the script must fail closed and report
  the conflict before any write.
- Changing `DEFAULT_STAFF_PASSWORD` to `Demo1234` affects existing E2E tests
  and helpers that create staff and immediately log in with `SEED_PASSWORD`
  (`demo1234`); identify and update all of them while keeping seed-account
  logins on lowercase `demo1234`.
- Adding all-session sign-out changes existing profile/password E2E flows
  that expected the browser to remain signed in; update those tests to the
  new contract and restore mutated test data with fresh logins.
- Blank last-name support touches shared display/search helpers; prefer a
  single trimmed-name helper where practical and avoid breaking seeded
  first+last displays, search, schedules, timesheets, team lists and payroll.
- Email suffix/domain validation must be server-side (not only UI), case-
  insensitive uniqueness must handle race/conflict with 409, and no response
  may leak hashes/tokens/plaintext. In-app confirmation dialogs must not send
  any mutation on Cancel.
- Release is gated on Independent Verifier PASS through the approved
  push-to-`main` → GitHub Actions gate/migrate/build/deploy/smoke pipeline;
  remote account provisioning uses credentials supplied only via environment,
  never committed or logged, and is verified read-only after execution.
- Worker build must still pass: new scripts/library must stay out of the
  Worker client/server bundle as appropriate and never import `node:sqlite`/
  `node:fs` on the Worker runtime path.

### Exit criteria

- AC-47–AC-50 satisfied: `/profile` email/password changes require current
  password + confirmation dialog, revoke all sessions/cookie and redirect to
  `/login`; new Staff accounts get `Demo1234`; blank-last-name accounts render
  and edit cleanly; provisioning module/CLI passes all local tests and refuses
  re-runs/conflicts atomically.
- `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run build`, `npm run gate`, `npm run test:e2e`, `npm run build:worker`
  and `git diff --check` pass at the exact Phase 11 HEAD; Independent Verifier
  PASS and PR-readiness PASS; no verify ⇄ fix round exceeds the max-3 cap.
- Verified HEAD merged/pushed to `main`; GitHub Actions deploy run green (gate
  → remote D1 migrations → Worker build/deploy `digipark` → `smoke:live`);
  `npm run provision:staff -- --remote` executed against production D1 with
  read-only verification of exact 24 accounts/roles/names/profiles/active
  state, old sessions invalid, live health/login/PWA and representative new
  manager/employee sign-in with `Demo1234`; manual subjective visual/handset
  review remains a human follow-up if needed.

### Validation

- Automated: `npm run db:reset`; `npm run lint`; `npm run typecheck`;
  `npm test`; `npm run build`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; targeted Phase 11 spec and provisioning acceptance
  tests; `git diff --check`; `git status --short`.
- Release: GitHub Actions run on `main` (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`) green; `npm run provision:staff --
  --remote` with Cloudflare env credentials; read-only remote D1 query and
  live smoke/login checks against `https://digipark.digipark.workers.dev`.

## Phase 12: Manager schedule cost, configurable shift areas and drag-and-drop assignment (RYA-84)

**Status:** COMPLETE (implementation independently verified) — Independent
Verifier PASS at `029caa6` (verify round 1; `.pipeline/verify-029caa6.md`;
AC-51–AC-55 + cumulative regression AC-1..AC-50 met; 0 open
blocking/material findings; 2 non-blocking advisories A1–A2; 0 verify ⇄ fix
rounds used of 3). PR-readiness: merge-ready from independent verification
evidence at `029caa6`. Board approved the Zone 1 plan via interaction
`0458b0e1-930c-4bc4-9587-40e670f5a7e5` (accepted 2026-12-28; clarification
answers recorded in `ANSWERS.md` Q-015, interaction
`5a93b57d-e798-4779-9a19-c3f9ab9dce2d`). Acceptance contract + red tests
`c75dd42`, implementation `029caa6` (32 files, +2168/-316); execution chain
RYA-85 → RYA-86 → RYA-87 PASS. Docs PASS record `69c6073` merged fast-forward
into `main` (`1185135..69c6073`) and pushed after Board release-gate approval
(interaction `4f76ebe5-8107-4f5f-befb-357174451232`, accepted
2026-12-28T02:32:14Z); GitHub Actions run `52210276015` green (gate → remote
D1 migration `006_phase12_schedule_areas` applied at
`2026-12-28T02:35:17.331Z` → build/deploy `digipark` → `smoke:live`).
Read-only D1 verification confirmed the six default areas with expected
ids/colours, 24 accounts/profiles aligned to the manifest (5 managers / 19
employees), 1 pre-existing draft shift intact and 0 orphaned area
references; live HTTP (24 checks) and Chromium desktop 1280×800 + mobile
390×844 UI (18 checks) verification on `https://digipark.digipark.workers.dev`
passed (manager cost, area add/delete with atomic replacement, drag/drop +
overwrite confirmation + prefilled Add shift + Assign fallback) and was
cleaned up restoring the six defaults. Remaining human follow-up: subjective
handset/desktop visual review, drag feedback, keyboard and screen-reader
review; advisories A1–A2 non-blocking.

**Branch:** `factory/phase-12-schedule-areas-cost-dragdrop` (from `main`
`1185135` + the RYA-84 planning commit)

### Outcome

Managers get a schedule page that reflects the real Kestrel Pavilion floor
areas and cost picture: the six fixed default shift areas
(`Manager/Supervisor`, `Retail`, `Birthday Party`, `Reception and 7D Cinema`,
`Guest Experience`, `7D`) replace the four legacy defaults everywhere with a
safe in-place migration; managers can add new areas and delete existing ones
directly on the Schedule page (synced with Settings → Areas), with in-use
deletion moving staff, shifts, clock sessions and timesheet entries to a
chosen replacement atomically before deleting; the schedule shows
manager-only daily cost per day and weekly cost using base paid hours × each
employee's current hourly rate; and desktop managers get a left-hand list of
all active staff to drag onto existing unassigned shifts (assign
immediately), filled shifts (explicit overwrite confirmation before any
request) or empty day/area cells (prefilled Add shift dialog), with an
accessible non-drag Assign fallback on desktop and manager mobile.

### Included work

- **Default areas + migration (AC-51):** update `SEED_AREAS`/`SEED_STAFF`
  (`src/lib/seed.ts`) and fresh production `src/lib/bootstrap.ts` to the six
  fixed areas/colours and remapped staff profile areas; add
  `migrations/006_phase12_schedule_areas.sql` renaming legacy baseline areas
  in place and adding `Birthday Party` and `7D` when missing on non-empty
  databases (no inserts on empty schema; custom areas preserved); align
  `src/lib/provision-staff.ts` baseline checks/manifest to new area names
  while keeping RYA-78 semantics; update seed/bootstrap/provisioning
  acceptance tests and all E2E fixtures/specs that use legacy area names.
- **Area management (AC-52):** extend `src/lib/store.ts` area functions
  (usage counts, duplicate-name guard, atomic replace-then-delete across
  `employee_profiles`, `shifts`, `clock_sessions`, `timesheet_entries`,
  last-area guard), `src/app/api/areas/route.ts` and
  `src/app/api/areas/[id]/route.ts` (`GET` usage counts for managers,
  `DELETE ?replacementAreaId=`), and add manager inline Manage shift areas
  on `ScheduleClient.tsx` (desktop + mobile) plus replacement-aware delete
  dialogs shared/aligned with `SettingsClient.tsx`.
- **Schedule cost (AC-53):** compute manager-only `costs` in
  `listSchedule` (`src/lib/schedule-store.ts`, `/api/schedule` response) with
  pure rounded per-shift/daily/weekly helpers; render `day-cost` per desktop
  day column, `weekly-cost` in toolbar (desktop + manager mobile) and
  `mobile-daily-cost` for selected day in manager mobile day/week views;
  omit costs for employees; refresh on shift/location/week changes.
- **Drag-and-drop + fallback (AC-54):** desktop two-column layout with left
  employee list (`ScheduleClient.tsx`, CSS in `globals.css`/Deputy mobile
  styles) containing all active staff; drag-and-drop onto unassigned shift
  (assign semantics), filled shift (overwrite confirmation dialog, cancel
  no-op, same-employee no-op, PATCH confirm), empty cell (prefilled
  ShiftDialog with employee/date/area/location, no write until Save); add
  accessible Assign control + employee picker dialog on every shift for
  desktop and manager mobile day/week views; preserve existing Edit/Add
  shift/open shift assign flows and mobile styling/overflow constraints.
- **Tests, docs and release (AC-55):** new Node acceptance tests (seed,
  migration legacy/fresh/custom, area CRUD/delete-reassignment rollback/RBAC,
  cost formula/rounding/privacy), new Playwright
  `e2e/35-phase12-schedule.spec.ts` covering desktop 1280px and mobile 390px
  for AC-51–AC-54 plus reload persistence/overflow; update superseded
  legacy-area assertions without weakening; update README, AGENTS,
  `docs/CLOUDFLARE_DEPLOYMENT.md`, TASKS/ROADMAP/MAP after verifier PASS;
  release via Board-approved merge/push + CI migration/deploy and live
  read-only verification.

### Acceptance criteria covered

AC-51, AC-52, AC-53, AC-54, AC-55; cumulative regression of AC-1–AC-50.

### Dependencies and risks

- Phase 11 is complete/released (`main` `1185135`); production D1 currently
  has the 24 provisioned accounts, 2 locations and legacy areas ids 1–4.
  Migration 006 must preserve FK references across `employee_profiles`,
  `shifts`, `clock_sessions` and `timesheet_entries`; renaming legacy rows in
  place keeps ids stable, and new areas are auto-incremented by SQLite/D1.
- Legacy area names appear in many tests/fixtures (`ac-01`, `ac-38`, `ac-49`,
  `e2e/support/env.ts`, schedule/settings/staff/clock/manager-mobile specs).
  They must be updated to the six new names rather than bypassed; acceptance
  must inventory every superseded assertion.
- `provision:staff` is a shipped one-time CLI whose tests build a simulated
  production baseline; updating its required areas/profile names must keep
  second-run/conflict refusal, atomicity and secret-free tests green.
- Schedule cost must stay manager-only and must not leak rates/costs into
  employee schedule/shift payloads; rounding must be deterministic
  (`Math.round` per shift) so day totals equal the sum of shift costs and week
  equals the sum of day totals.
- Drag-and-drop must be an enhancement, never the only path: keyboard/touch
  fallback on desktop and manager mobile, focus management, dialogs closing
  on Escape, ≥40px mobile targets, and no horizontal overflow at 1280px or
  390px; existing schedule E2E and manager mobile tests must stay green.
- `migrations/006` must apply cleanly via both `createFreshMigratedDatabaseFile`
  (`db.exec`) and `migrateDatabase`/remote D1 statement splitting; avoid
  SQLite-only syntax not supported by D1.

### Exit criteria

- AC-51–AC-55 satisfied: six default areas seeded/migrated everywhere with
  safe legacy upgrade; inline manager add/delete with atomic reassignment
  across all four referencing tables and last-area/duplicate/RBAC guards;
  manager-only daily/weekly cost with required desktop/mobile displays and
  employee privacy; desktop drag-and-drop with overwrite confirmation,
  empty-cell prefilled Add shift dialog, and accessible Assign fallback
  everywhere.
- `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run build`, `npm run gate`, `npm run test:e2e`, `npm run build:worker`
  and `git diff --check` pass at the exact Phase 12 HEAD; Independent
  Verifier PASS + assessment-only PR-readiness PASS; no verify ⇄ fix round
  exceeds max 3.
- After explicit Board release approval: verified HEAD merged/pushed to
  `main`, GitHub Actions deploy run green (gate → remote D1 migrations →
  Worker build/deploy `digipark` → smoke), and read-only production D1/live
  verification confirms six areas, intact staff/shift/timesheet references
  and live manager schedule/cost/area flows.

### Validation

- Automated: `npm run db:reset`; `npm run lint`; `npm run typecheck`;
  `npm test`; `npm run build`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; targeted Phase 12 Node/Playwright specs;
  `git diff --check`; `git status --short`.
- Release: GitHub Actions run on `main` (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`) green; read-only D1 verification of
  areas and references; live `https://digipark.digipark.workers.dev`
  health/login/manager schedule checks.

## Phase 13: Employee strip assigned-hours counter and single Digipark Sydney baseline (RYA-95)

**Status:** COMPLETE — implementation independently verified and released.
Independent Verifier PASS at `8dfaaff` (verify round 1;
`.pipeline/verify-8dfaaff.md`; AC-56–AC-58 + cumulative regression
AC-1..AC-55 met; 0 open blocking/material findings; 2 non-blocking advisories
A1–A2; 0 verify ⇄ fix rounds used of 3). PR-readiness: merge-ready from
independent verification evidence at `8dfaaff`. Board approved the Zone 1
plan via interaction `e7184633-c0c2-4d6e-ada4-cd7351fa0f04` (accepted
2026-12-28T11:20:13Z; clarification answers recorded in `ANSWERS.md` Q-016,
interaction `14b1437e-c8fb-4e5e-8d69-8e788621eee3`). Acceptance contract +
red tests `1b63b03`, implementation `8dfaaff` (18 files, +404/-78); execution
chain RYA-96 → RYA-97 → RYA-98 PASS. Docs PASS record `297941e` fast-forwarded
into `main` (`b4091a3..297941e`) and pushed after Board release-gate approval
(interaction `be3feba2-2a19-4257-9c35-0bbe6141eebc`, accepted
2026-12-28T12:42:32Z); GitHub Actions run `52297571591` green (gate → remote
D1 migration `007_phase13_location` applied at
`2026-12-28T12:46:22.554Z` → build/deploy `digipark` → `smoke:live`).
Read-only D1 verification confirmed exactly one location `Digipark Sydney`
(id 1, `1 Harbour Esplanade`, NSW), legacy two-location rows gone, 24
users/profiles aligned to the manifest on location 1 (0 mismatches), 6
default areas and 0 orphaned location references. Live HTTP API (20 checks)
and desktop 1280×800 + employee desktop + manager mobile 390×844 UI (22
checks) verification on `https://digipark.digipark.workers.dev` passed
(inline `7.50`/`1.00`/`0.00`/`7.67 hrs` counters, location filter, search
ignored, week navigation, reload persistence, no overflow, employee/mobile
surface guards, Settings → Locations add/edit/in-use 409/unused delete on
desktop + mobile) and was cleaned up restoring the single `Digipark Sydney`
baseline. Remaining human follow-up: subjective visual, keyboard and
screen-reader review; advisories A1–A2 non-blocking.

**Branch:** `factory/phase-13-hours-counter-digipark-sydney` (from `main`
`b4091a3` + the RYA-95 planning commit `66e4cfe` + Board-approval record
`31c9fa6`)

### Outcome

Managers see at a glance how many hours each active employee is assigned in
the schedule week they are viewing: every item in the desktop drag-and-drop
employee strip shows a two-decimal `X.XX hrs` counter right beside the
employee's name (for example `0.00 hrs`, `1.00 hrs`, `7.67 hrs`), scoped to
the viewed Monday–Sunday week and selected location, counting draft and
published assigned paid shifts minus unpaid breaks, excluding open shifts and
leave, and refreshing immediately after drag/drop and other schedule edits.
The seeded and production baseline is consolidated to one **Digipark Sydney**
location (migration 007 moves any legacy `North Quay` references, renames the
primary location in place, and preserves manager-created custom locations),
while managers keep the existing easy Settings → Locations add/edit/delete
flow to create more locations later.

### Included work

- **Assigned-hours counter (AC-56):** add a pure helper module (for example
  `src/lib/schedule-hours.ts`) computing per-employee paid minutes for the
  viewed week (`weekStart..weekStart+6`, assigned draft+published shifts only,
  open/leave/unavailable excluded, positive durations, `durationMinutes`
  already equals end−start−unpaid break) and formatting rounded-to-0.01 hours
  as `0.00 hrs`; wire it into the desktop manager employee strip in
  `ScheduleClient.tsx` so each active employee item shows the counter inline
  next to the name with stable test selectors (`data-testid="employee-hours"`,
  optional `data-hours`), updating via the existing reload path after
  assignments/edits/publish/week/location changes; CSS in `globals.css` uses
  tabular numerals and preserves no horizontal overflow at 1280px; desktop
  strip only (mobile/accessible pickers unchanged).
- **Single location baseline + migration 007 (AC-57):** update
  `src/lib/seed.ts` to one location `Digipark Sydney` (id 1; preserve
  address/state fields) and all seeded staff profiles to primary location id
  1; update `src/lib/bootstrap.ts` fresh production baseline to one
  `Digipark Sydney` location; update `src/lib/provision-staff.ts`
  `REQUIRED_LOCATIONS`/manifest/preflight to `Digipark Sydney` for all 24
  accounts (keep exact emails/roles/names/areas/rates/dates/reuse/refusal/
  atomicity/secret-free behavior); add D1-compatible forward-only
  `migrations/007_phase13_location.sql` that moves all references from legacy
  `North Quay` to the primary legacy baseline location across
  `employee_profiles`, `shifts`, `clock_sessions`, `timesheet_entries` and
  `shift_offers`, renames the primary location to `Digipark Sydney` in place
  (preserving id/address/state), then deletes only the legacy `North Quay`
  row, leaving custom locations/areas untouched and inserting nothing on an
  empty fresh schema or already-consolidated DB. Retain/verify Settings →
  Locations manager add/edit/delete and use of newly added locations in
  Schedule filter/Staff form; tests previously needing two seeded locations
  create/clean up a temporary location through the manager API/UI.
- **Tests, docs and release (AC-58):** new Node acceptance tests for the
  hours helper/formatting/rules and migration 007 (legacy with references in
  all five tables, custom locations preserved, fresh empty, already
  migrated/idempotent, D1 split-statement path, orphan checks); new Playwright
  spec for the desktop hours counter (zero/draft+published/open excluded/
  location filter/week navigation/live drag updates/placement/no overflow)
  and manager add/use/delete temporary location; update superseded location
  assertions in existing Node/E2E fixtures/specs without weakening; update
  `README.md`, `docs/CLOUDFLARE_DEPLOYMENT.md`, `AGENTS.md` as needed, and
  planning docs after verifier PASS; release only after Independent Verifier
  PASS and explicit Board release approval (merge/push, CI deploy applying
  migration 007, live/read-only D1 verification).

### Acceptance criteria covered

AC-56, AC-57, AC-58; cumulative regression of AC-1–AC-55 with superseded
baseline location assertions updated (single `Digipark Sydney` location).

### Dependencies and risks

- `main` is at released `b4091a3` (Phase 12 complete). Production D1 read-only
  probe on 2026-12-28 confirmed two baseline locations (`Kestrel Pavilion` id
  1 with all 24 profiles, `North Quay` id 2 unreferenced), 0 shifts, 0
  clock/timesheet rows; migration 007 must still move references defensively
  for any legacy/local DB fixture and preserve FK integrity across all five
  referencing tables.
- The baseline location name appears across Node tests, E2E specs/fixtures and
  docs; acceptance must inventory every occurrence and update it without
  weakening coverage, distinguishing business-name/site prose (`Kestrel
  Pavilion`, which stays editable as business name) from location selectors
  (now `Digipark Sydney` or a manager-created temporary location).
- Pre-existing schedule-hours files that appeared before RYA-95 planning were
  committed outside the Zone 2 chain as `b57c57c` on side branch
  `factory/phase-13-employee-hours-counter` (hours counter only, tests labelled
  RYA-93, no Digipark Sydney/location work). That commit is unverified, is not
  part of this plan's base, and is preserved untouched but excluded from the
  Phase 13 branch (which starts from `main` `b4091a3` + the RYA-95 planning
  commit); the Acceptance Engineer must author the red tests and contract on
  the Phase 13 branch without bypassing the red-test-first chain.
- Existing manager Settings → Locations add/edit/delete already exists and
  must keep working on desktop and mobile; no new location UI is required,
  but tests must prove a manager can add a location and use it in Schedule/
  Staff and that employee/unauthenticated mutation remains forbidden.
- Hours counter must not leak cost/rate data or appear for employees/mobile;
  rounding must be deterministic (`Math.round(totalPaidMinutes * 100 / 60)`
  or equivalent integer arithmetic) so e.g. 40m = `0.67 hrs`, 460m = `7.67 hrs`;
  existing Phase 12 drag/drop/cost tests must stay green.

### Exit criteria

- AC-56–AC-58 satisfied: desktop manager strip counter exact per Board
  answers with live updates and no overflow; local seed, bootstrap,
  `provision:staff` and migration 007 yield one `Digipark Sydney` baseline
  location with intact references/custom locations and retained manager
  add/edit/delete; docs/tests updated without weakening.
- At exact Phase 13 HEAD: `npm run db:reset`, `npm run lint`,
  `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
  `npm run test:e2e`, `npm run build:worker`, `git diff --check` and
  `git status --short` pass; Independent Verifier PASS and assessment-only
  PR-readiness PASS; at most 3 verify ⇄ fix rounds.
- After explicit Board release approval: verified HEAD merged/pushed to
  `main`, GitHub Actions deploy run green (gate → remote D1 migration 007 →
  Worker build/deploy `digipark` → smoke), read-only D1 verification confirms
  one `Digipark Sydney` location with 24 intact profiles and zero orphans, and
  live hours counter/location-add smoke checks pass.

### Validation

- Automated: `npm run db:reset`; `npm run lint`; `npm run typecheck`;
  `npm test`; `npm run build`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; `git diff --check`; `git status --short`; targeted
  Phase 13 Node/Playwright specs; `Remote D1 migration probe` via
  `npm run db:migrate:remote` during approved release only.
- Manual/post-release: read-only production D1 query for locations, profiles,
  counts and orphans; live manager desktop 1280px schedule hours counter
  (zero/draft+published/drag assignment/week switch) and Settings add/delete
  temporary location at `https://digipark.digipark.workers.dev`.

## Phase 14: Manager-only Pay Categories page, default categories and mass employee assignment (RYA-99)

**Status:** COMPLETE and released — Independent Verifier PASS at `13fdbc1`
(verify round 1; `.pipeline/verify-13fdbc1.md`; AC-59–AC-63 + cumulative
regression AC-1..AC-58 met; 0 open findings; 2 non-blocking advisories
A1–A2; 0 verify ⇄ fix rounds used of 3). PR-readiness: merge-ready from
independent verification evidence at `13fdbc1`. Board approved the Zone 1
plan via interaction `2e442344-d45d-4e87-a5fd-e547110fbf46` (accepted
2026-12-30T07:37:30Z; clarification answers recorded in `ANSWERS.md` Q-017,
interaction `2bc7015d-7aac-4fd9-a4ed-7967243e966b`, answered 2026-12-30)
and approved the release gate via interaction
`c8599721-3272-441c-b993-9fd6cd67110e` (accepted 2026-12-30T08:54:14Z).
Acceptance contract + red tests `a58bd2f`, implementation `906d6ec` (24
files, +2053/-61), Board-approved test-only fixture corrections `13fdbc1`;
execution chain RYA-100 → RYA-101 → RYA-102 PASS (123/123 Node tests,
177/177 Playwright E2E). Docs PASS record `ab24253` pushed to `main`
(`be1fc01..ab24253`); GitHub Actions deploy run `52715989091` green (gate →
remote D1 migration `008_phase14_pay_categories` applied
`2026-12-30T08:57:20.459Z` → build/deploy `digipark` → `smoke:live`).
Read-only D1 verification confirmed migrations 001–008, exactly the three
default categories with exact rates, 24 existing staff unassigned with
unchanged hourly rates (4 pre-existing `$33.05` rates, 3 pre-existing
2026-12-29 shifts and 2 pre-existing manager sessions preserved, 0 orphaned
refs); live HTTP API (23 checks) and desktop 1280×800 + manager mobile
390×844 UI (13 checks) passed and cleaned up restoring the baseline.
Remaining human follow-up: subjective visual/keyboard/screen-reader review.

**Branch:** `factory/phase-14-pay-categories` (from `main` `be1fc01`, which
includes the released Phase 13 completion record; planning commits `bd9e9b2`
and `97da1c2`, acceptance `a58bd2f`, implementation `906d6ec`, test-only
fixture corrections `13fdbc1`, docs PASS record)

### Outcome

Managers have a dedicated, manager-only **Pay Categories** page at
`/pay-categories` where they can create pay categories, edit existing ones
(including the three defaults), and mass-assign employees by ticking them in
a list. Each category stores three AUD hourly rates — Normal (weekday and
Saturday), Sunday and Public holiday. Defaults are `Casual`
($33.05 / $46.00 / $72.00), `Part-time(Employees)` ($0.00 / $0.00 / $0.00)
and `Part-time(Managers)` ($0.00 / $0.00 / $0.00). An employee belongs to at
most one category; the category is the source of truth for that employee's
hourly rate and drives their Schedule cost and Payroll day rates. Employees
without a category keep their existing individual hourly rate and global
payroll multiplier behavior, and existing/production staff are not
auto-assigned by the migration.

### Included work

- **Data model, defaults, seed/bootstrap and migration 008 (AC-59):** add
  `pay_categories` (trimmed case-insensitively unique name ≤120, non-negative
  integer `normal_rate_cents`/`sunday_rate_cents`/
  `public_holiday_rate_cents`, timestamps) and nullable
  `employee_profiles.pay_category_id REFERENCES pay_categories(id)` plus
  index. Seed (`src/lib/seed.ts`) and fresh production bootstrap
  (`src/lib/bootstrap.ts`) insert exactly the three defaults in order
  (`Casual` 3305/4600/7200, `Part-time(Employees)` 0/0/0,
  `Part-time(Managers)` 0/0/0) and leave every staff profile unassigned with
  its existing hourly rate unchanged; seed/reset remains deterministic and
  idempotent. Add D1-compatible forward-only
  `migrations/008_phase14_pay_categories.sql`: create table/column/index,
  insert the three defaults only when a baseline business row exists
  (duplicate-guarded; zero rows on fresh empty schema), preserve all
  existing staff rows/rates/roles/areas/locations with null category, work via
  both `db.exec` and split-statement D1 batch, keep `provision:staff` behavior
  compatible with new/reused accounts unassigned.
- **Manager-only pay-category API and Staff synchronization (AC-60):**
  `GET /api/pay-categories` (list with `assignedEmployeeCount`),
  `POST /api/pay-categories` (required name + three rates; 201), `PATCH
  /api/pay-categories/{id}` (partial; 404/409; atomically syncs assigned
  employees' `hourly_rate_cents` to a changed Normal rate),
  `PUT /api/pay-categories/{id}/employees` (exact `employeeIds` list makes
  membership; listed employees assigned/moved and synced to Normal rate,
  omitted prior members unassigned retaining last synced hourly rate;
  atomic/idempotent), and `DELETE /api/pay-categories/{id}` with
  `?replacementCategoryId=<other>` or `?unassignEmployees=true` (unused needs
  neither; in-use without choice 409; last category 409; replacement/
  unassignment and delete atomic; 400/401/403/404/409 `{ error }` shapes,
  unknown keys rejected, parameterised SQL, no partial writes). Extend
  manager Staff API records with `payCategoryId`/`payCategoryName`, keep
  `hourlyRateCents` derived from the category Normal rate, and reject
  conflicting direct `hourlyRateCents` PATCHes on assigned staff while
  allowing other field edits/unchanged rates; `/api/profile` omits category/
  rate fields.
- **Manager `/pay-categories` page and navigation (AC-61):** server-protected
  `src/app/(app)/pay-categories/page.tsx` + client UI with category list
  (name, formatted AUD Normal/Sunday/Public-holiday rates, assigned count),
  create/edit forms (including defaults), delete confirmation dialog showing
  affected count with replacement select or explicit leave-unassigned option
  (disabled until choice; Cancel/Escape/backdrop no request; last category
  blocked), per-category mass-assignment employee checklist (pre-ticked
  members; save assigns/moves/unassigns; count/Staff refresh), `role="alert"`
  errors and `role="status"` success messages, persistence across reload.
  Add **Pay Categories** link to manager desktop nav and manager mobile
  account drawer/menu; employees/unauth cannot reach page/API; no horizontal
  overflow at 1280px/390px, ≥40px mobile targets, visible labels, keyboard/
  focus/Escape behavior. Staff UI shows assigned category and read-only/
  disabled derived hourly-rate field with guidance; uncategorized staff keep
  editable hourly rate.
- **Schedule cost and Payroll category day-rate calculations (AC-62):**
  category-assigned employees use category day rates for Schedule cost
  (Public holiday > Sunday > weekday/Saturday = Normal rate; per-shift
  `Math.round(durationMinutes × dayRateCents / 60)`, daily/weekly sums;
  draft+published assigned, location-scoped, open excluded, search ignored)
  and Payroll (ordinary = `roundHalfUp(ordinaryMinutes × dayRateCents / 60)`;
  global overtime threshold/multiplier applied on top of day rate; Saturday
  Normal; super/PAYG unchanged; draft previews reflect current rates;
  finalised payslips immutable; existing CSV/payslip flows retained).
  Uncategorized employees keep existing normal-rate Schedule estimate and
  global multiplier payroll golden checks. Employee schedule/calendar/profile
  responses expose no category/rate/cost data.
- **Tests, docs, regression and release gate (AC-63):** new Node acceptance
  tests for seed/bootstrap/migration 008 matrix, pay-category API validation/
  RBAC/CRUD/assignment/delete replacement/unassign/last-category/atomicity,
  Staff sync/rejection, schedule-cost and payroll day-rate goldens (including
  Casual $33.05/$46/$72 and 9h weekday `$264.40 + $49.58` overtime) and
  uncategorized fallback; new Playwright spec covering manager desktop
  1280px and manager mobile 390px Pay Categories list/create/edit/delete/
  assignment/Staff/Schedule Sunday+PH cost/payroll draft preview/RBAC/no
  overflow; update existing superseded assertions (e.g. StaffRecord shape or
  nav assertions) without weakening/skipping. Update `README.md`,
  `docs/CLOUDFLARE_DEPLOYMENT.md`, `AGENTS.md` (migration 008), planning
  docs after verifier PASS. Release only after Independent Verifier PASS and
  explicit Board release approval: merge/push, CI apply migration 008, deploy
  `digipark`, smoke, read-only D1/live verification (three defaults exact, 24
  existing staff unassigned with unchanged hourly rates, live page/create/
  edit/assign/delete/Schedule cost/payroll preview smoke and cleanup).

### Acceptance criteria covered

AC-59, AC-60, AC-61, AC-62, AC-63; cumulative regression of AC-1–AC-58.

### Dependencies and risks

- `main` is at released Phase 13 record `be1fc01` (verified implementation
  `8dfaaff`; migrations 001–007 applied in production D1; 24 provisioned
  profiles, 1 baseline location `Digipark Sydney`, 6 default areas, no
  shifts/timesheets). Migration 008 must add the new table/column without
  altering any existing profile row/rate and insert defaults only when the
  baseline business exists; fresh local seed and fresh production bootstrap
  create the same defaults independently.
- Existing tests/fixtures may assert exact Staff API/record keys, seed/business
  table counts, navigation link sets or exact HTML; adding `payCategoryId`/
  `payCategoryName` and a manager nav link must update superseded assertions
  without weakening coverage. Existing schedule-cost/payroll golden tests use
  uncategorized staff and must remain green; category tests must cover
  public-holiday priority over Sunday, Saturday = Normal, rounding half-up,
  overtime on top of day rate, draft vs finalised snapshot and location/search
  scope.
- Category rates drive existing `hourly_rate_cents`: Normal-rate edits,
  assignments/moves and replacement-deletion must update assigned staff in the
  same atomic batch as category mutations, avoid partial writes on
  invalid/duplicate/unknown input, and keep Staff PATCH safe for unrelated
  field edits. Unassignment retains the last synced hourly rate so pay never
  silently drops to zero.
- Migration 008 must remain D1-compatible (no transaction control/PRAGMA/
  SQLite-only syntax outside supported `ALTER TABLE ADD COLUMN ... REFERENCES`/
  `INSERT ... SELECT ... WHERE`), apply identically via `db.exec` and
  `splitSqlStatements` D1 batch, and avoid inserts on a fresh empty schema.
- No employee access to pay-category management, rates, costs or category
  fields; no secrets/generated DB files committed; release actions remain
  gated by explicit Board approval after Independent Verifier PASS.

### Exit criteria

- AC-59–AC-63 satisfied: three default categories with exact names/rates in
  seed/bootstrap/migration 008, existing staff unassigned and unchanged;
  manager-only pay-category API/UI with validation/RBAC/atomic mass
  assignment/move/unassign/delete replacement/last-category guard; Staff
  source-of-truth display/read-only rate behavior; category day rates in
  Schedule cost and Payroll with uncategorized fallback; docs updated;
  cumulative AC-1–AC-58 regression green without weakened/skipped tests.
- At exact Phase 14 HEAD: `npm run db:reset`, `npm run lint`,
  `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
  `npm run test:e2e`, `npm run build:worker`, `git diff --check` and
  `git status --short` pass; Independent Verifier PASS and assessment-only
  PR-readiness PASS; at most 3 verify ⇄ fix rounds.
- After explicit Board release approval: verified HEAD merged/pushed to
  `main`, GitHub Actions deploy run green (gate → remote D1 migration 008 →
  Worker build/deploy `digipark` → smoke), read-only D1 verification confirms
  the three default categories with exact rates and 24 existing staff
  unassigned with unchanged hourly rates, and live desktop/mobile Pay
  Categories + Schedule cost + payroll preview smoke checks pass and clean up.

### Validation

- Automated: `npm run db:reset`; `npm run lint`; `npm run typecheck`;
  `npm test`; `npm run build`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; `git diff --check`; `git status --short`; targeted
  Phase 14 Node/Playwright specs; D1 migration probe for migration 008 via
  local/split-statement path; remote D1 migration during approved release
  only.
- Manual/post-release: read-only production D1 verification of
  `pay_categories` rows/rates and `employee_profiles.pay_category_id` null for
  all 24 staff with unchanged hourly rates; live manager desktop 1280px and
  manager mobile 390px `/pay-categories` create/edit/mass-assign/delete
  cleanup, Schedule Sunday/public-holiday cost and draft payroll preview
  checks at `https://digipark.digipark.workers.dev`.

## Phase 15: Schedule UX — Default Week Template, copy previous week, one-click clone, draft pruning and publish-all safeguard (RYA-104)

**Status:** COMPLETE and released — Independent Verifier PASS at `b9a24bf`
(verify round 1; `.pipeline/verify-b9a24bf.md`; AC-64–AC-69 + cumulative
regression AC-1..AC-63 met; 0 open findings; 2 non-blocking advisories A1–A2;
0 verify ⇄ fix rounds used of 3). PR-readiness: merge-ready from independent
verification evidence at `b9a24bf`. Board accepted the Zone 1 plan and pinned
defaults in `ANSWERS.md` Q-018 via interaction
`813a28d6-417d-4dfb-ae69-7200c667296e` (accepted 2026-12-30T10:46:34Z) and
approved the release gate via interaction
`1119596d-1678-4328-95bc-91b7c17a0093` (accepted 2026-12-30T12:27:06Z).
Acceptance contract + red tests `f26c337`, implementation `c161a33`,
test-only fixture corrections `b9a24bf`; execution chain RYA-105 → RYA-106 →
RYA-107 PASS (147/147 Node tests, 184/184 Playwright E2E). Docs PASS record
`ff18833` pushed to `main` (`387b2e3..ff18833`); GitHub Actions deploy run
`52749882006` green after re-run (attempt 2: gate → remote D1 migration
`009_phase15_week_shift_templates` applied `2026-12-30T12:32:11.830Z` →
build/deploy `digipark` → `smoke:live`). Read-only D1 verification confirmed
migrations 001–009, exactly the six expected default `week_template_slots`
with exact times/breaks/active days, schema/index
`idx_week_template_slots_area`, preserved 6 areas/1 location/3 pay
categories/24 active profiles/3 pre-existing 2026-12-29 shifts (ids 34–36)/
2 pre-existing manager sessions (`33`, `71`), and 0 leftover test data. Live
HTTP API (16 checks) and desktop 1280×800 + manager mobile 390×844 UI (16
checks) passed and cleaned up restoring baseline. Remaining human follow-up:
subjective visual/keyboard/screen-reader review.

**Branch:** `factory/phase-15-schedule-ux` (from `main` `387b2e3`, which
includes the released Phase 14 completion record and migration 008; planning
commit `d6a7c8e`, acceptance `f26c337`, implementation `c161a33`, test-only
fixture corrections `b9a24bf`, docs PASS record `ff18833`)

### Outcome

Managers build weekly rosters much faster on the Schedule page (desktop
1280px and manager mobile 390px): maintain a persisted, editable Default Week
Template of standard shift slots per area (start/end, unpaid break, active
Mon–Sun days, multiple slots per area); load those slots into the viewed week
for the active location with one click only when explicitly requested; copy
the previous week's shifts forward either as unassigned drafts (default) or
with valid assigned staff; clone any shift into an unassigned draft in the same
cell with one click; scan lighter/dashed empty-slot drafts, delete unwanted
drafts in one click and keep cards compact and accessible; and publish drafts
safely with an explicit three-option dialog whenever unassigned template drafts
exist so leftover slots are not accidentally broadcast as public Open shifts.
Existing drag-and-drop assignment, hours/cost counters, dialogs, RBAC, offline
behavior and cumulative AC-1–AC-63 remain green.

### Included work

- **Data model, defaults, seed/bootstrap, migration 009 and template API
  (AC-64):** add D1-compatible forward-only
  `migrations/009_phase15_week_shift_templates.sql` creating
  `week_template_slots` (`id`, `area_id REFERENCES areas(id)`,
  `start_time`, `end_time`, `break_minutes CHECK >= 0`, canonical Mon–Sun
  `active_days` 7-char `'1'/'0'`, timestamps, `area_id` index).
  Seed (`db:reset`) and fresh bootstrap create exactly six editable defaults:
  Manager/Supervisor 09:00–17:00 break 30 Mon–Fri; Retail, Reception and 7D
  Cinema, Guest Experience and 7D each 09:00–17:00 break 30 Mon–Sun; Birthday
  Party 10:00–16:00 break 0 Fri–Sun. Migration inserts the six defaults only
  on an existing baseline (business + matching baseline area present,
  duplicate-guarded; zero rows on fresh empty schema), preserves all custom
  areas/staff/shifts/timesheets/pay categories, works through `db.exec` and
  split-statement D1 batch. Manager-only `/api/week-template` GET/POST and
  `/api/week-template/{id}` PATCH/DELETE with validation (`400`), missing
  `404`, RBAC `401/403`, ordered `activeDays` weekday arrays, `{ error }`
  shapes, parameterised SQL. Area deletion atomically removes the deleted
  area's template slots without changing existing usage-count shapes;
  deleting an area with only template slots succeeds.
- **Load default shifts and Copy previous week APIs (AC-65):** manager-only
  `POST /api/schedule/load-defaults` expands template active weekdays for the
  viewed Monday–Sunday week and requested location into unassigned `draft`
  shifts (`notes: ""`), skipping candidates matched by existing
  location/date/area/start/end/break, in one atomic `batch()` with no
  notifications; returns `{ createdCount, skippedCount, shifts }`; repeated
  calls do not duplicate; no auto-create on week navigation. Manager-only
  `POST /api/schedule/copy-week` (`mode: "slots" | "assigned"`) copies previous
  week shifts at the target location +7 days as drafts preserving
  area/location/time/break/notes, skipping exact target slots, in one atomic
  batch; `slots` leaves all unassigned; `assigned` keeps employees only when
  active, not on approved leave at target date and free of hard conflicts
  against existing shifts or earlier copies, otherwise creates the draft
  unassigned and reports `{ sourceShiftId, date, employeeId, employeeName,
  reason }`; returns created/skipped/created records/unassigned summary.
- **Schedule template/load/copy UI (AC-65):** manager desktop/mobile toolbar
  **Week template** button plus entry in Manage shift areas open an accessible
  Week template dialog listing slots (area, times, break, active days) with
  add/edit/delete for any live area, Mon–Sun checkboxes, `role="alert"`/
  `role="status"`, reload persistence, Escape/Cancel no-write, focus
  management, >=40px mobile targets and no overflow at 1280px/390px. Toolbar
  **Load default shifts** (1-click API + status summary) and **Copy previous
  week** (confirmation dialog with Slots only recommended default vs Include
  assigned staff, target week/location summary, no request until confirm,
  Escape/Cancel no-op, post-copy summary incl. conflict reasons) plus a
  prominent empty-week banner with both actions when the viewed location scope
  has zero shifts. `All locations` uses the first/default location and shows
  the target; unassigned drafts keep $0.00 and 0.00 hrs. Employees never see
  actions/templates; offline errors use `role="alert"` with no replay.
- **One-click clone and draft pruning/compact cards (AC-66, AC-67):**
  manager-only `POST /api/shifts/{id}/clone` exact-body `{}` creates an
  unassigned `draft` copy with same date/area/location/start/end/break/notes
  regardless of source assignment/status/linked timesheets, returning `201
  { shift, warnings: [] }`; existing `/duplicate` untouched. Every desktop
  `shift-block` and manager-mobile `mobile-shift`/`deputy-week-block` gets a
  Copy button (`data-testid="copy-shift"`, accessible name Copy, tooltip)
  calling clone immediately and rendering the same-cell unassigned draft.
  Unassigned drafts use lighter/dashed empty-slot styling, `data-empty-slot=
  "true"` and visible empty-slot label/badge while preserving existing Open
  text/attributes. Manager schedule responses add `hasLinkedTimesheets`;
  draft cards without linked timesheets get one-click Delete
  (`data-testid="delete-shift"`, accessible name Delete) calling existing
  DELETE with error alert and no confirmation; published/linked cards retain
  Edit-dialog delete + 409 guard. Compact no-wrap icon/action buttons with
  tooltips/aria-labels (Copy, Assign, Delete on eligible drafts, Edit;
  existing Assign/Edit names and `assign-shift` preserved); desktop card body
  or Edit opens Edit dialog; mobile >=40px targets and zero horizontal
  overflow at 390px; focus-visible/keyboard support. Optional Copy to other
  days picker deferred/out of scope.
- **Publish-all safeguard (AC-68):** extend manager-only
  `POST /api/shifts/publish-all` with optional `mode`: `assigned` (safe
  default when omitted), `assigned_and_delete_unassigned`, `all`; response
  `{ mode, published, shifts, warnings, assignedPublished, openPublished,
  unassignedDeleted, unassignedRemaining }`. Assigned-only publishes assigned
  drafts and leaves unassigned drafts; assigned+delete removes unassigned
  drafts (409 if linked timesheets) and publishes assigned; all publishes
  assigned plus open shifts; all updates/deletes/notifications atomic and
  validation failures 400/409 leave zero changes. UI publishes immediately
  only when no unassigned drafts exist; otherwise accessible
  `publish-all-dialog` shows "N assigned drafts, M unassigned drafts" and
  three radio options defaulting to Publish assigned shifts only, Cancel/
  Escape no-op, alert/status feedback, existing assigned-only flow unchanged.
- **Tests, docs, full gate, independent verification and release (AC-69):**
  new Node acceptance tests for migration 009 matrix (legacy/fresh/split/
  idempotent/custom data), seed/bootstrap, template CRUD/validation/RBAC/area
  delete cleanup, load-defaults atomicity/weekdays/location/dedupe, copy-week
  modes/conflicts/skip/atomicity, clone-as-unassigned-draft, publish-all modes
  and failure rollback, `hasLinkedTimesheets`/employee privacy and unchanged
  service-worker mutation behavior; new Playwright spec
  `e2e/38-phase15-schedule-ux.spec.ts` at desktop 1280px and manager mobile
  390px covering all UI flows/RBAC/visual/compact/touch/no-overflow and
  regression; update superseded assertions without weakening/skipping (no
  `.skip`/`.only`). Update README (template/load/copy/clone/draft actions/
  publish modes/APIs/migration 009), docs/CLOUDFLARE_DEPLOYMENT.md (migration
  009 behavior/fresh-empty/baseline defaults/custom areas/forward-only
  rollback/live verification), AGENTS.md layout/migrations notes, planning
  docs status only after Independent Verifier PASS; no secrets/generated DB.
  Exact HEAD checks: `npm run db:reset`, lint, typecheck, `npm test`, build,
  `npm run gate`, `npm run test:e2e`, `npm run build:worker`, `git diff
  --check`, `git status --short`; Independent Verifier PASS + assessment-only
  PR-readiness PASS; max 3 verify ⇄ fix rounds; release only after explicit
  Board release approval (push/merge, CI migration 009, deploy `digipark`,
  smoke, read-only D1/live verification and cleanup).

### Acceptance criteria covered

AC-64, AC-65, AC-66, AC-67, AC-68, AC-69; cumulative regression of AC-1–AC-63.

### Dependencies and risks

- `main` is at released Phase 14 completion record `387b2e3` (verified
  implementation `13fdbc1`; migrations 001–008 applied in production D1; 24
  provisioned profiles, 1 baseline location `Digipark Sydney`, 6 default
  areas, 3 default pay categories, 0 shifts/timesheets/clock sessions).
  Migration 009 adds a new table/index and default slots only for matching
  baseline areas when the business row exists; fresh seed/bootstrap create
  defaults independently; custom areas and all existing data remain
  untouched.
- Schedule UI/state and API shape compatibility: adding toolbar/actions/card
  controls and `hasLinkedTimesheets` must not break existing selectors
  (`shift-block`, `mobile-shift`, `deputy-week-block`, `assign-shift`,
  accessible names Edit/Assign, legend keys, drag/drop, cost/hours counts) or
  existing E2E flows. Existing tests that assert exact action counts/layout or
  publish-all direct behavior may need superseded updates without weakening.
- Publish-all transactional safety: pairwise conflict validation, notifications
  and deletes must stay in one atomic batch; any validation error must leave
  all drafts/statuses/notifications unchanged. Unassigned drafts must never be
  published as Open shifts except under explicit `mode: "all"` from the
  dialog/API.
- Copy-week semantics: skip exact target slots to avoid duplicates, use target
  location only, preserve notes/times/break/area, mark all new shifts draft,
  and leave employees unassigned when inactive/on approved leave/hard
  conflict; no notifications or modifications to source/existing shifts.
- New routes must remain D1/Worker compatible (async SQL + `batch()`, no
  `node:sqlite`/`node:fs` on Worker path), parameterised SQL, consistent
  `{ error }` JSON, manager-only RBAC, and no schema changes requiring SQLite-
  only syntax. Service worker caches only existing schedule/calendar/timesheets
  GETs; new write endpoints are not cached/queued and offline errors surface
  via `role="alert"` with no replay.
- Optional multi-day copy picker is deferred; if Board wants it, scope it
  before Zone 2 rather than expanding silently. Release remains gated by
  Independent Verifier PASS and explicit Board approval.

### Exit criteria

- AC-64–AC-69 satisfied: migration 009/seed/bootstrap defaults exact and
  forward-only D1-compatible; template CRUD manager-only with validation/
  atomic area-delete cleanup; Load default shifts and Copy previous week
  atomic, deduped, location-scoped and no auto-create on navigation; one-click
  Clone creates unassigned same-date drafts; empty-slot styling/attribute,
  direct draft Delete with linked-timesheet protection, compact actions and
  mobile accessibility/no-overflow; publish-all modes/dialog safeguard counts
  and atomicity; new Node/Playwright tests and docs; cumulative AC-1–AC-63
  regression green without weakened/skipped tests.
- At exact Phase 15 HEAD: `npm run db:reset`, `npm run lint`,
  `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
  `npm run test:e2e`, `npm run build:worker`, `git diff --check` and
  `git status --short` pass; Independent Verifier PASS and assessment-only
  PR-readiness PASS; at most 3 verify ⇄ fix rounds.
- After explicit Board release approval: verified HEAD merged/pushed to
  `main`, GitHub Actions deploy run green (gate → remote D1 migration 009 →
  Worker build/deploy `digipark` → `smoke:live`), read-only D1 verification
  confirms migration 009 and the six default template slots with existing
  staff/areas/data preserved, and live desktop 1280px + manager mobile 390px
  template/load/copy/clone/draft delete/publish-all (+ RBAC) smoke checks pass
  and clean up restoring baseline data.

### Validation

- Automated: `npm run db:reset`; `npm run lint`; `npm run typecheck`;
  `npm test`; `npm run build`; `npm run gate`; `npm run test:e2e`;
  `npm run build:worker`; `git diff --check`; `git status --short`; targeted
  Phase 15 Node/Playwright specs; D1 migration probe for migration 009 via
  local/split-statement path; remote D1 migration only during approved release.
- Manual/post-release: read-only production D1 verification of
  `week_template_slots` (six default slots exact, custom data intact,
  migrations 001–009); live manager desktop 1280px and manager mobile 390px
  Week template edit, Load default shifts, Copy previous week both modes,
  one-click Copy/draft Delete, publish-all dialog modes and RBAC/cleanup at
  `https://digipark.digipark.workers.dev`.
