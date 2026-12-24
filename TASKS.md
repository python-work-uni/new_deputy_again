# Project tasks

## Current phase

**Phase 2 — Rostering, availability, leave, offers/swaps and schedule notifications**
(planned 2026-12-24 after Phase 1 verified PASS; executing on phase branch
`factory/phase-2-rostering` from Phase 1 branch HEAD on
`factory/phase-1-foundation`).

**Phase 1 status:** VERIFIED PASS at commit `cdf4251` on
`factory/phase-1-foundation` (Independent Verifier report
`.pipeline/verify-cdf4251.md`; RYA-29 → RYA-30 → RYA-31 complete). Phase 1
covers AC-1..AC-8, AC-33, AC-34. Advisories were non-blocking; the generated
`AGENTS.md` block advisory was cleaned up in follow-up docs commit `37a03e7`.
Board approved `SPEC.md` and the roadmap/Phase 1 plan on 2026-12-24 via
interaction `52acfc60-b1bd-42b0-a1d2-892f861b61ef`.

Execution chain for Phase 2 (Paperclip sub-issues): Acceptance Engineer →
Implementer (blocked by Acceptance) → Independent Verifier (blocked by
Implementer). Local-only; no push, merge or PR without explicit Board approval.

Phase 2 is detailed below (P2-T1–P2-T9). Later phases are described only in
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

## Phase 2 tasks (planned 2026-12-24)

Phase 2 builds on the verified Phase 1 foundation (`src/lib/db.ts`,
`src/lib/schema.ts` migrations, `src/lib/store.ts`, `src/lib/auth.ts` guards,
`src/lib/validation.ts`, `src/lib/errors.ts`, `src/components/AppShell.tsx`,
`src/app/globals.css` tokens and existing `/schedule` and `/calendar`
placeholders). All Phase 2 work stays local on `factory/phase-2-rostering`.
Dates/times are handled in the business timezone (`Australia/Sydney`, including
DST boundaries); store UTC timestamps/ISO strings in SQLite and derive local
day/time display consistently across schedule, availability, leave and tests.
Domain rules belong in pure/testable modules plus transactional DB helpers.

### P2-T1 Schema, migrations, domain time/conflict helpers and tests

- **Scope:** add migration `002_phase2_rostering` (new tables only; keep
  Phase 1 schema intact) for shifts (employee nullable for open shifts,
  location, area, date, start/end times or UTC start/end, unpaid break minutes,
  notes, status draft/published, timestamps), open-shift requests, recurring
  weekly availability (per weekday available flag + optional start/end), date-
  specific availability blocks, leave requests (type Annual/Sick-Personal/
  Unpaid, inclusive start/end dates, reason, status pending/approved/declined/
  cancelled, manager note, decision metadata), shift offers (+ eligible
  location/named coworker, note, status, accepted-by metadata), shift swaps
  (requesting shift, target shift, requester/target employee, note, status,
  acceptance metadata, manager metadata), and notifications (per-user,
  type, title/body, related entity, read_at, created_at). Add any columns
  needed for a future linked-timesheet deletion guard without breaking Phase 1
  tests (`timesheet_entries` groundwork or equivalent check hook for AC-10).
- **Domain helpers:** `Australia/Sydney` local date/time ↔ UTC conversion using
  built-in Intl (no new runtime dependency), Monday–Sunday week bounds, shift
  duration/payable minutes (`end - start - break`), interval overlap, weekly
  availability match with optional times, date-specific unavailability,
  inclusive leave day counts, and conflict/warning evaluation:
  - hard error: invalid shift timing (end after start, duration <= 24h,
    `0 <= break < duration`), overlap with another non-deleted shift for the
    same assigned employee, assignment on date covered by approved leave;
  - soft warning: outside weekly availability or on date-specific unavailable
    date, returned in API `warnings` array and rendered on shift/legend.
  Seed data: no active Phase 1 seed breakage; optionally deterministic seeded
  availability/leave/shift fixtures may be added only if Phase 1 seed tests
  still pass (prefer tests creating their own data via APIs/reset).
- **Acceptance criteria:** AC-9, AC-10, AC-11, AC-14, AC-15 (groundwork),
  AC-33.
- **Automated validation:** `npm test` (unit tests for timezone/DST conversion,
  week bounds, duration/break rules, overlap, availability matching, leave day
  counts, conflict vs warning classification, migration idempotence/seed
  reset); `npm run db:reset`; `npm run gate`.
- **Manual validation:** `npm run db:reset` runs cleanly on an existing Phase 1
  DB and fresh DB; no DB files tracked.
- **Dependencies or blockers:** verified Phase 1 foundation.
- **Rollback:** revert P2-T1 commits; migrations are additive and `db:reset`
  restores baseline.

### P2-T2 Manager schedule API and Week-by-Area shell (desktop + mobile)

- **Scope:** schedule/shift APIs (manager-authored) with consistent auth/RBAC
  and JSON errors:
  - list/get schedule for a week + location (+ optional employee/area/search
    filters) returning shifts grouped/annotated for manager view, published
    team view, and employee own view (see P2-T3); draft shifts only to
    managers;
  - create/edit/duplicate/delete shifts with all AC-10 fields and draft or
    published status; `publish`/`unpublish` single shift and publish all drafts
    in a week; server-side validation + hard conflicts (`409`/`400` per
    contract) + soft `warnings` array; published shift delete blocked once a
    linked timesheet entry exists;
  - notification generation hook/records for shift publish/assignment/change/
    cancellation (rendered by P2-T8).
- **UI:** manager `/schedule` desktop Week by Area grid Mon–Sun with
  previous/next/today navigation, location switcher, employee search/filter,
  area bands with colour pills, shift blocks positioned by day and grouped by
  area, Open shifts section, and status legend (empty, published, draft, open,
  warnings, leave, unavailable). Shift dialog for create/edit/duplicate/delete
  with employee or open/unassigned, location, area, date, start/end, unpaid
  break, notes, draft/published, publish/unpublish controls. Mobile schedule
  day list/week view with date navigation and create/edit via touch-friendly
  controls; no horizontal overflow at 390px; manager placeholders replaced with
  real data.
- **Acceptance criteria:** AC-9, AC-10, AC-11, AC-18 (event hooks).
- **Automated validation:** `npm test`; `npm run test:e2e` (manager builds,
  saves drafts, publishes/unpublishes, edits/duplicates/deletes, reload
  persistence, location switch, search/filter, legend; conflict overlap/leave
  rejection; availability warning visible; mobile 390px no overflow);
  `npm run gate`.
- **Manual validation:** desktop Week-by-Area visual review against
  `deputy_extract_taste` desktop taste; handset schedule check; verify draft
  shifts invisible to employees.
- **Dependencies or blockers:** P2-T1.
- **Rollback:** revert P2-T2 commits; `/schedule` returns to placeholder.

### P2-T3 Employee calendar, personal schedule and upcoming shifts

- **Scope:** employee-facing published schedule APIs/views using the shared
  schedule engine: personal `/calendar` week grid (desktop) and mobile weekly
  schedule + day list showing only that employee's published shifts with date,
  start–end time, area, location, break, duration and status (including
  pending offer/swap state), weekly shift count and total hours; upcoming
  shifts on `/home`; read-only published team Week-by-Area view for employees;
  enforce that draft shifts are never exposed via any page or API response;
  role/ownership hardening (employee cannot request another employee's private
  calendar data beyond published team schedule).
- **Acceptance criteria:** AC-12, AC-3, AC-33.
- **Automated validation:** `npm test`; `npm run test:e2e` (employee calendar
  desktop + mobile weekly/day list and totals, Home upcoming shifts, team
  read-only view, draft invisibility server-side/UI, RBAC checks); `npm run
  gate`.
- **Manual validation:** desktop and 390px calendar/day-list visual review; no
  horizontal overflow; verify draft shift created as manager never appears for
  employee.
- **Dependencies or blockers:** P2-T1, P2-T2.
- **Rollback:** revert P2-T3 commits; `/calendar` and Home return to
  placeholders.

### P2-T4 Open shifts and requests

- **Scope:** open shift creation/assignment lifecycle: manager can create an
  unassigned published open shift; employees see open shifts for their
  location(s) and submit a request to work one; manager can assign any active
  employee directly or approve one requester; assignment fills the shift (now
  published assigned), marks other pending requests not selected, re-validates
  AC-11 conflicts (overlap/leave hard errors; availability warnings), and
  creates notifications for affected employees. UI on manager schedule + mobile
  day list, employee calendar/mobile open shifts; actions guarded and
  transactional.
- **Acceptance criteria:** AC-13, AC-11, AC-18.
- **Automated validation:** `npm test` (state transitions, conflicts,
  transaction rollback); `npm run test:e2e` (open shift visible to location
  employees, request, direct assign, approve requester, other requests not
  selected, conflict rejection, notifications created); `npm run gate`.
- **Manual validation:** manager Open shifts section + mobile request flow
  review; verify non-matching location employees do not see the open shift.
- **Dependencies or blockers:** P2-T2, P2-T3.
- **Rollback:** revert P2-T4 commits; open shifts revert to unassigned rows
  with no request flow.

### P2-T5 Availability management

- **Scope:** employee weekly availability editor (per weekday: available or
  unavailable, optional start/end time) and date-specific unavailable entries
  with add/remove; persistence via authenticated APIs; manager visibility
  while scheduling (availability info and unavailable markers on schedule/
  calendar); feed AC-11 soft warnings; employee self only, manager read
  visibility; compact responsive UI reachable from profile/schedule/calendar
  and mobile Account menu. No half-day availability complexity.
- **Acceptance criteria:** AC-14, AC-11.
- **Automated validation:** `npm test` (validation, own-only authorization,
  persistence); `npm run test:e2e` (employee edits weekly + date block, reload
  persists, manager sees markers and warning on out-of-availability
  assignment, no overflow mobile/desktop); `npm run gate`.
- **Manual validation:** availability editor desktop + 390px check; verify
  unavailable marker appears on manager schedule and employee calendar.
- **Dependencies or blockers:** P2-T1, P2-T2, P2-T3.
- **Rollback:** revert P2-T5 commits.

### P2-T6 Leave/time-off requests and approvals

- **Scope:** leave lifecycle: employee requests Annual, Sick/Personal or
  Unpaid leave with start date, end date and reason; view own leave balances/
  history; cancel a pending request; manager approves or declines with
  optional note; approval rejects overlapping pending/approved requests and
  insufficient Annual/Sick balance (whole days inclusive), deducts requested
  days on approval; decline/cancel never deducts; approved leave appears on
  calendars/schedule and blocks shift assignment per AC-11; cancelling approved
  leave restores balance; each decision creates employee notification. All
  multi-record balance/status changes atomic; RBAC/own-only enforced.
- **Acceptance criteria:** AC-15, AC-11, AC-18, AC-3.
- **Automated validation:** `npm test` (balance math, overlap rejection,
  insufficient balance, cancel restore, transactions); `npm run test:e2e`
  (employee request/history/cancel, manager approve/decline, balance update and
  restore, calendar/schedule display, shift assignment blocked, notifications,
  cross-user denial); `npm run gate`.
- **Manual validation:** leave request/history mobile + desktop review;
  manager approval UI.
- **Dependencies or blockers:** P2-T1, P2-T2, P2-T5.
- **Rollback:** revert P2-T6 commits; leave rows removed by `db:reset`.

### P2-T7 Shift offers and shift swaps

- **Scope:** coverage and swap workflows with strict transactional conflict
  re-validation:
  - **Offers (AC-16):** employee offers own published shift for coverage to
    whole location or named active coworker with optional note; withdraw
    pending offer; eligible coworkers accept; manager approves or declines
    accepted offers; approval reassigns shift only after re-running AC-11
    checks (blocks with clear error on conflict); shift remains with original
    employee until approval; involved users notified.
  - **Swaps (AC-17):** employee requests swap of one own published shift with
    one published shift of another active employee (same business, optional
    note); target employee accepts or declines; manager review dialog compares
    both slots with optional note and Approve/Decline; approval atomically
    swaps both assignments after conflict validation (conflicts block approval
    with no partial change); declines/withdrawals leave both unchanged;
    involved users notified.
  - UI dialogs responsive on desktop and handset; APIs guarded by participant/
    manager checks and reject inactive/other-user shifts.
- **Acceptance criteria:** AC-16, AC-17, AC-11, AC-18, AC-3.
- **Automated validation:** `npm test` (state machines, conflict rollback,
  atomic swap, authorization); `npm run test:e2e` (offer create/accept/manager
  approve + reassignment + conflict block + withdraw; swap request/accept/
  manager compare-and-approve + slot swap + conflict block + decline/withdraw
  unchanged; notifications; mobile dialog review no overflow); `npm run gate`.
- **Manual validation:** handset swap dialog + offer flow review; verify both
  shifts unchanged after decline/withdraw and after blocked approval.
- **Dependencies or blockers:** P2-T2, P2-T3, P2-T5, P2-T6.
- **Rollback:** revert P2-T7 commits; shifts remain as originally assigned.

### P2-T8 Notification center (desktop bell + mobile list)

- **Scope:** per-user notification APIs (list newest first, unread count, mark
  read / mark all read) with strict user isolation; generate notifications for
  all AC-18 actions (publish/assignment/change/cancellation, open-shift request
  outcomes, leave decisions, offer/swap decisions); desktop shell bell with
  unread badge/popover; mobile notifications list reachable from shell/Account
  menu; opening marks read and unread count updates/persists across reload;
  timestamps and empty states; accessible labels/keyboard/Escape behavior.
- **Acceptance criteria:** AC-18, AC-3, AC-33.
- **Automated validation:** `npm test` (unread/read persistence, user
  isolation); `npm run test:e2e` (events create notifications, badge count,
  popover/list newest-first, mark read persists after reload, another user
  never sees notifications, mobile list layout); `npm run gate`.
- **Manual validation:** desktop bell/popover + mobile list visual review; no
  overflow; keyboard/Escape closes popover.
- **Dependencies or blockers:** P2-T2, P2-T4, P2-T6, P2-T7 (hooks exist; can
  implement shell UI in parallel once API contract is set).
- **Rollback:** revert P2-T8 commits; bell placeholder removed, records remain
  inert.

### P2-T9 Phase 2 regression, documentation and gate hardening

- **Scope:** consolidate/extend unit + E2E coverage for AC-9..AC-18 (desktop
  and mobile viewports, deterministic isolated DB, creation of test fixtures
  via APIs and cleanup); confirm all Phase 1 tests still pass without changes;
  update `README.md` (schedule/availability/leave/offers/swaps/notifications
  usage, seed/demo walkthrough) and `AGENTS.md` if commands/notes change;
  `git diff --check`; no secrets/generated DBs/stray files or `.pipeline`/taste
  files tracked; verify `npm run db:reset`, `npm run gate`, `npm run test:e2e`.
- **Acceptance criteria:** AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15,
  AC-16, AC-17, AC-18, plus regression AC-1..AC-8, AC-33, AC-34.
- **Automated validation:** `npm run db:reset`; `npm run gate`; `npm run
  test:e2e`; `git diff --check`; `git status --short`.
- **Manual validation:** end-to-end manager + employee walkthrough from fresh
  `db:reset`: build/publish week, employee calendar, open shift request,
  availability edit, leave request/approval, offer and swap approval, read
  notifications; desktop + 390px visual/taste check; no horizontal overflow.
- **Dependencies or blockers:** P2-T1–P2-T8.
- **Rollback:** revert specific task commits; final Phase 2 rollback is
  reverting all `factory/phase-2-rostering` commits locally.

## Phase 1 tasks (completed — verified PASS at cdf4251)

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

## Phase 1 acceptance contract (adopted at /acceptance, 2026-12-24)

These are the exact test-harness interfaces the red acceptance tests in
`tests/acceptance/` and `e2e/` address. They are derived from `SPEC.md` and the
P1 tasks above; P1-T1–P1-T9 must wire the app to them (they do not change the
product scope).

### Commands, harness and docs

- `package.json` scripts: `dev` (`next dev`), `build` (`next build`), `start`
  (`next start`, forwarding extra args such as `-p <port>`), `lint` (ESLint),
  `typecheck` (`tsc --noEmit`), `test` (`node --test`, discovering
  `tests/**/*.test.mjs` including `tests/acceptance/**`), `test:e2e`
  (`playwright test`), `gate` (`npm run lint && npm run typecheck && npm test &&
  npm run build` in that order), `db:reset` (drop/recreate/seed the DB at
  `process.env.DATABASE_PATH || "data/harbourline.db"`).
- Playwright (`playwright.config.ts`) runs one production server on
  `http://localhost:3107` with `DATABASE_PATH=.tmp/e2e/harbourline-e2e.db`,
  launched by `npm run db:reset && npm run build && npm run start -- -p 3107`.
  The DB is reset once per E2E run; specs run serially (`workers: 1`) and clean
  up any seeded data they mutate.
- `AGENTS.md` at repo root documents all seven commands (`npm run lint`,
  `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
  `npm run test:e2e`, `npm run db:reset`). `README.md` documents local run,
  all nine seeded account emails, password `demo1234`, cookie name
  `harbourline_session`, `DATABASE_PATH`/`data/harbourline.db`, demo walkthrough
  and PWA/auth notes.
- `.gitignore` ignores `node_modules/`, `.next/`, `.env`/`.env.*` (except
  `.env.example`), `data/`, `*.db`/`*.sqlite` files, `.tmp/`, `.pipeline/`,
  `deputy_extract_taste/`, `test-results/`, `playwright-report/`. No `.env`
  secrets, DB files, build output, pipeline files or reference images are
  tracked.

### SQLite schema and seed (P1-T2)

- SQLite file path: `DATABASE_PATH` env override, default
  `data/harbourline.db` (gitignored). `node:sqlite` (`DatabaseSync`),
  parameterised statements and transactions.
- Phase 1 tables/columns (snake_case; later phases may add tables/columns):
  - `business(id, name, timezone, currency, week_start)` — single row seeded as
    `Kestrel Pavilion`, `Australia/Sydney`, `AUD`, `monday` (case-insensitive
    weekday allowed in DB).
  - `locations(id, name, address, state)` — seeded `Kestrel Pavilion` and
    `North Quay`.
  - `areas(id, name, colour)` — `colour` is `#rrggbb` hex; seeded `Floor Lead`
    `#40406d`, `Guest Desk` `#1f77bc`, `Reception` `#108f6e`, `Kitchen`
    `#ba4993`.
  - `users(id, email, password_hash, role, active, created_at, updated_at)` —
    `role` is `manager|employee`; `email` unique case-insensitively; `active`
    boolean/integer; `password_hash` is a Node `scrypt` salted hash (per-user
    random salt; never plaintext).
  - `employee_profiles(user_id, first_name, last_name, preferred_name, phone,
    employment_type, start_date, primary_location_id, area_id,
    hourly_rate_cents, annual_leave_days, sick_leave_days)` —
    `employment_type` is `full-time|part-time|casual`; money in integer AUD
    cents; start date `YYYY-MM-DD`.
  - `sessions(id, token_hash, user_id, expires_at, revoked_at)` — random
    session token stored only as a hash; expiry/revocation server-side.
- Exact seeded accounts (all password `demo1234`): manager `maya@kestrel.test`
  (Maya Lin, $45.00, Floor Lead); employees `owen@kestrel.test` (Owen Patel,
  full-time, Floor Lead, 3250), `tessa@kestrel.test` (Tessa Brooks, part-time,
  Guest Desk, 3000), `liam@kestrel.test` (Liam Novak, casual, Guest Desk,
  2950), `sora@kestrel.test` (Sora Chen, casual, Guest Desk, 2900),
  `nadia@kestrel.test` (Nadia Reyes, part-time, Reception, 2850),
  `rianna@kestrel.test` (Rianna Pereira, casual, Kitchen, 2700),
  `vincent@kestrel.test` (Vincent Chen, full-time, Kitchen, 2800),
  `elizabeth@kestrel.test` (Elizabeth Petrova, full-time, Floor Lead, 3300).
  Full-time/part-time leave balances 20 annual / 10 sick days; casual 0/0.
  Every profile has a valid primary location from the two seeded locations.
  Seed/reset is deterministic and idempotent (no random IDs, no duplicate rows
  on repeated reset, no plaintext passwords).
- `npm run db:reset` exits 0 with `DATABASE_PATH` set, leaves a consistent
  baseline, and repeated runs against the same file produce the same business/
  locations/areas/accounts (password hashes may differ per-user salt).
- No public signup, tenant-creation or organisation-switcher route/API exists:
  `/signup`, `/register`, `/tenants`, `/tenants/new`, `/organisations`,
  `/organizations`, `/org/switch`, `/api/signup`, `/api/register`,
  `/api/tenants`, `/api/organizations`, `/api/organisations` answer 404 (never
  200 or a working signup; unauthenticated page paths may instead 3xx redirect
  to `/login` and unauthenticated API paths may instead return `401` JSON).

### HTTP/auth/API contract

- Cookie: `harbourline_session`, `Path=/`, `HttpOnly`, `SameSite=Lax`,
  `Secure` when `NODE_ENV=production` (the E2E production server), documented
  max-age. Login creates a server-side session row; logout revokes it
  server-side and clears the cookie.
- `POST /api/auth/login` JSON `{ email, password }` → `200 { user: { id, email,
  role, ... } }` + `Set-Cookie`. Missing fields → `400`; invalid credentials
  (unknown email or wrong password) → `401` with the same generic `{ error }`
  message (never reveals whether the email exists). Deactivated users cannot
  log in (`401`), and existing sessions of deactivated users are rejected.
- `POST /api/auth/logout` with a session → `200`/`204`, clears cookie and
  revokes the server session; reusing the old cookie on a protected page
  redirects to `/login` and on a protected API returns `401` JSON.
- Signed-in users visiting `/login` are redirected away (to `/home`). `/`
  redirects to `/home` when signed in or `/login` otherwise. Unauthenticated
  page requests redirect (3xx) to `/login`; unauthenticated `/api/*` requests
  return `401` JSON (never HTML).
- JSON errors use a consistent top-level shape `{ error: string }` (optional
  `fields`/`details` allowed); `Content-Type: application/json`; statuses
  `400`, `401`, `403`, `404`, `409` as applicable; never stacks, source paths,
  password hashes, tokens or plaintext passwords. Invalid payloads make no
  partial writes.
- Resources use camelCase JSON fields matching the UI/DB concepts:
  - Profile: `GET /api/profile` → `200 { profile: { id, email, role, active,
    firstName, lastName, preferredName, phone, employmentType, startDate,
    primaryLocationId, areaId, hourlyRateCents, annualLeaveDays,
    sickLeaveDays } }` (no password/token/hash fields). `PATCH /api/profile`
    accepts only `{ preferredName, phone }`; any identity/role/pay/leave/active
    field (`id`, `userId`, `firstName`, `lastName`, `email`, `role`,
    `hourlyRateCents`, `employmentType`, `startDate`, `primaryLocationId`,
    `areaId`, `annualLeaveDays`, `sickLeaveDays`, `active`) is rejected
    `400`/`403` with no changes. `?userId=` never exposes another user.
    `POST /api/profile/password` `{ currentPassword, newPassword }` requires
    both non-empty and the correct current password (`400`/`401`/`403` for
    wrong/missing current, no change); on success old password stops working
    and new password logs in (`200`/`204`).
  - Staff (manager-only, all mutations; reads manager-only):
    - `GET /api/staff` → `{ staff: [...] }`; query filters `q` (case-insensitive
      substring over names/email), `locationId`, `areaId`, `status`
      (`active|inactive`), combinable.
    - `GET /api/staff/[id]` → `{ staff: {...} }`; `404` if missing.
    - `POST /api/staff` requires `firstName, lastName, email, employmentType,
      startDate, primaryLocationId, areaId, hourlyRateCents, annualLeaveDays,
      sickLeaveDays`; optional `preferredName, phone, role` (default
      `employee`), `active` (default true); `201 { staff: {...} }`. Validates
      all fields; duplicate email (case-insensitive) → `409`; bad enum/date/
      negative or non-integer cents/negative leave/nonexistent IDs → `400`.
      Initial password creation is not exercised by Phase 1 acceptance tests.
    - `PATCH /api/staff/[id]` partial update, all-or-nothing validation;
      `active: false` deactivates, `active: true` reactivates; `409` when
      deactivating the last active manager; `404` unknown id; returned staff
      includes `active` and all fields.
    - Employee attempts on `/api/staff*` → `403` JSON, no data change.
  - Business settings (manager-only):
    - `GET /api/settings` → `{ settings: { businessName, timezone, currency,
      weekStart } }` (defaults Kestrel Pavilion / Australia/Sydney / AUD /
      monday); `PATCH /api/settings` partial; `businessName` non-empty trimmed;
      `timezone` valid IANA timezone (e.g. `Australia/Sydney`,
      `Australia/Brisbane`); `currency` 3 uppercase letters (e.g. `AUD`);
      `weekStart` one of `monday`..`sunday` (case-insensitive; stored
      lowercase). Invalid payload → `400`, no partial change. Employee
      attempts → `403`.
  - Locations (manager-only mutations; authenticated reads allowed):
    - `GET /api/locations` → `{ locations: [{ id, name, address, state }] }`.
    - `POST /api/locations` `{ name, address?, state? }` (name required
      non-empty) → `201 { location: {...} }`; `PATCH /api/locations/[id]`;
      `DELETE /api/locations/[id]` → `200`/`204` when unused, `409` JSON when
      referenced by a staff profile or other record (no orphan records), `404`
      unknown id. Employee mutations → `403`.
  - Areas (manager-only mutations; authenticated reads allowed):
    - `GET /api/areas` → `{ areas: [{ id, name, colour }] }`.
    - `POST /api/areas` `{ name, colour }` (name required non-empty; colour
      must match `^#[0-9a-fA-F]{6}$`) → `201 { area: {...} }`;
      `PATCH /api/areas/[id]`; `DELETE /api/areas/[id]` → `200`/`204` unused,
      `409` when in use, `404` unknown id. Invalid colour → `400`.
      Employee mutations → `403`.
- SQL injection payloads in login, search/filters, IDs and text fields are
  treated literally or rejected; auth is never bypassed and tables remain
  intact. Manager `/api/staff` list and `/api/profile` never expose password
  hashes or session tokens.

### UI, shell and PWA contract

- Login page: visible labels `Email` and `Password`; submit button named
  `Sign in`; failure shown in a `role="alert"` region with the same generic
  message for unknown email and wrong password. Login success lands on
  `/home`.
- Authenticated shell: every route renders `<main>` and a visible `<h1>`.
  Desktop primary nav is `<nav aria-label="Primary navigation">` with links
  `Home` (`/home`), `Schedule` (`/schedule`), `Timesheets` (`/timesheets`),
  `Team` (`/team`); manager also sees `Payroll` (`/payroll`), `Staff`
  (`/staff`), `Settings` (`/settings`). Employee desktop nav omits `/staff` and
  `/settings` links. Active link has `aria-current="page"`. Account menu is a
  button with accessible name `Account menu`, containing a `Profile` link
  (`/profile`) and `Log out` control.
- Mobile bottom nav is `<nav aria-label="Mobile navigation">` with links
  `Home` (`/home`), `Team` (`/team`), `Schedule` (`/schedule`), `Timesheets`
  (`/timesheets`); fixed floating pill, ~87% viewport width (within ±5%), 52px
  tall, white, pill radius, active link uses violet `#3e1cb9` and/or tint
  `#ece3ff`, touch targets ≥40×40px. The `Account menu` on mobile exposes
  `Profile` and `Payroll` links for both roles and `Staff`/`Settings` links for
  managers only, plus `Log out`.
- Routes `/home`, `/schedule`, `/calendar`, `/timesheets`, `/team`, `/payroll`,
  `/profile`, `/staff` (manager), `/settings` (manager) load for their allowed
  roles (placeholders where later phases fill content) with no 404/500 dead
  ends; no horizontal overflow at 390px and 1280px on any route or `/login`.
  Employee visits to `/staff` and `/settings` are redirected (e.g. `/home`) or
  return 403 without leaking staff/settings content.
- Desktop (`1280px`): Inter, body `14px/20px`, `h1` `28px/34px` weight 600,
  `<header>` 64px tall, active nav tab flat `#d8d8d8` with 0 radius and 64px
  height, body ink `#1e163c` on white `#ffffff`, no pure `rgb(0,0,0)` text, no
  box-shadow blur >16px or alpha >0.25, primary button `#3d1cba` with 8px
  radius (not pill), controls ≥40px tall.
- Mobile (`390px`): Roboto, body `15px/22px`, `h1` `22px/28px` weight 700,
  lilac ground `#f3f2f7`, ink `#1e163b`, white cards with 16px radius, primary
  controls ≥40px tall/wide.
- Design tokens exposed as CSS custom properties on `:root` with exact values:
  `--hl-desktop-ground:#ffffff`, `--hl-desktop-panel:#f9f9fb`,
  `--hl-desktop-ink:#1e163c`, `--hl-desktop-line:#e0dfe5`,
  `--hl-desktop-control:#f3f2fb`, `--hl-desktop-accent:#3d1cba`,
  `--hl-desktop-shift:#d2f8d9`, `--hl-desktop-published:#1f9d3a`,
  `--hl-desktop-requested:#ba4993`, `--hl-desktop-alert:#af1105`,
  `--hl-desktop-radius:8px`, `--hl-mobile-ground:#f3f2f7`,
  `--hl-mobile-surface:#ffffff`, `--hl-mobile-ink:#1e163b`,
  `--hl-mobile-accent:#3e1cb9`, `--hl-mobile-accent-soft:#ece3ff`,
  `--hl-mobile-action:#d8eddc`, `--hl-mobile-action-ink:#0c8527`,
  `--hl-mobile-approved:#31a46d`, `--hl-mobile-approved-bg:#f4faf6`,
  `--hl-mobile-pending:#d6aa41`, `--hl-mobile-pending-bg:#fffaea`,
  `--hl-mobile-radius:16px`.
- Fonts self-hosted via `@fontsource` (no requests to
  `fonts.googleapis.com`/`fonts.gstatic.com` or any external origin).
- Settings page `/settings` manager-only; tabs/links named `Profile`,
  `Business`, `Locations`, `Areas`; business form labels `Business name`,
  `Timezone`, `Currency`, `Week start`; locations/areas lists expose
  `Edit`/`Delete` row actions and `Add location`/`Add area` buttons; location
  form labels `Name`, `Address`, `State`; area form labels `Name`, `Colour`;
  `Save` controls. Business name/area colour/location edits persist after
  reload and reflect in settings/selectors.
- Staff page `/staff` manager-only: shows seeded staff; search field labelled
  `Search staff`; `Add staff` button opens/links a form with labels `First
  name`, `Last name`, `Preferred name`, `Email`, `Phone`, `Employment type`,
  `Start date`, `Primary location`, `Area`, `Hourly rate (AUD)`, `Annual leave
  balance (days)`, `Sick leave balance (days)`, `Role`; `Save` control; row
  actions `Edit` and `Deactivate`/`Reactivate`; confirms deactivation. Profile
  page `/profile`: labels `Preferred name`, `Phone`, `Save profile`; password
  form labels `Current password`, `New password`, button `Change password`.
- PWA: `/manifest.webmanifest` reachable unauthenticated with `name` containing
  `harbourline`, non-empty `short_name`, `start_url` `/` or `/home`, `display:
  "standalone"`, valid taste colour `theme_color`/`background_color`, icons
  array with `192x192` and `512x512` PNG icons plus at least one icon whose
  `purpose` includes `maskable`; each icon URL is PNG, unauthenticated `200`,
  and actual PNG dimensions match declared size. `/login` and `/home` HTML
  include `<link rel="manifest">` (resolving to the manifest),
  `<meta name="theme-color">`, `<meta name="viewport">`; `apple-touch-icon`
  link present. `/sw.js` unauthenticated `200` JavaScript at root scope with
  install/activate handlers, `skipWaiting`, `clients.claim`, shell precache
  (manifest, icons and an offline fallback URL matching `/offline/i`), fetch
  fallback; offline fallback asset returns unauthenticated `200` HTML. In
  production the app registers `/sw.js` with scope `/` (`navigator
  .serviceWorker.ready`) without console errors, and its cache contains the
  shell/manifest/icon/offline entries.

### Manual validation (Phase 1 acceptance)

These checks remain inherently manual/subjective and are recorded here instead
of brittle automated assertions:

- **AC-6 / AC-7 taste fidelity:** compare the login page, desktop shell
  (`/home`, `/schedule`, `/settings`, `/profile`) and mobile shell (390px) side
  by side with `deputy_extract_taste/desktop/taste/index.html` and
  `deputy_extract_taste/mobile/index.html`: palette roles (white ground, plum
  ink, lavender controls/indigo accent, mint shift blocks and semantic borders;
  lilac mobile ground, violet/mint), type scale, 8px/16px radii, flat active
  desktop tab, left rail/vertical settings rail, floating pill nav, status
  pills, shadows and spacing; confirm no dark chrome, pure-black text, heavy
  card shadows or pill primary CTAs.
- **AC-6 / AC-7 placeholder route visual review:** visit every nav item at
  1280px and 390px for manager and employee; confirm placeholders are polished
  and consistent with the shells, mobile exposes every role-allowed task via
  the Account menu/bottom nav, and keyboard tab order shows visible
  `:focus-visible` outlines.
- **AC-1 persistence across app restart:** run `npm run db:reset`, start the
  app, change a manager-entered value (e.g. business name), stop and restart
  the app against the same DB file; confirm the value persists without
  duplicate seed rows; run `npm run db:reset` and confirm baseline restored.
- **AC-8 PWA installability:** in Chromium DevTools → Application → Manifest
  confirm valid installable icons/service worker; install/open standalone
  window; go offline and confirm the offline shell/fallback is not a blank
  error page (authenticated schedule/timesheet caching is Phase 5).
- **AC-34 self-contained operation:** from a fresh clone/install with no
  network, run `npm ci`, `npm run gate`, `npm run test:e2e`, `npm run db:reset`;
  confirm only local Node/npm and SQLite are needed, no external API keys or
  accounts, `git status --short` clean of generated DBs/secrets, and README
  instructions let a new developer log in as the seeded manager/employee.

## Rollback notes (Phase 1)

- All work stays local on `factory/phase-1-foundation`; nothing is pushed,
  merged or released without explicit Board approval.
- Each task is committed as a reviewable batch so a defect can be reverted with
  `git revert <sha>` without touching unrelated tasks.
- The SQLite database is regenerable at any time with `npm run db:reset`;
  never commit DB files.

## Completed

### Phase 1 — Foundation, authentication, staff/HR and design shell (VERIFIED PASS)

- **Verified commit:** `cdf4251ca44dec8f1e5137eb99812a1276ef0351` on
  `factory/phase-1-foundation` (implementation commits `c5c7c72` → `cdf4251`).
- **Independent Verifier evidence:** `.pipeline/verify-cdf4251.md` — Verdict
  `PASS`, 0 blocking gaps, 5 non-blocking advisories. Required commands all
  passed: `npm run db:reset`, `npm run gate` (14/14 unit tests, 23 routes
  build), `npm run test:e2e` (41/41 Chromium), `git diff --check`.
- **ACs verified:** AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-33,
  AC-34.
- **Tasks complete:** P1-T1, P1-T2, P1-T3, P1-T4, P1-T5, P1-T6, P1-T7, P1-T8,
  P1-T9 (all verified through the RYA-29 → RYA-30 → RYA-31 chain).
- **Post-verification docs hygiene:** `37a03e7` committed the Next.js-generated
  `AGENTS.md` block (advisory #1); behavior unchanged from `cdf4251`.
- **Follow-up advisories tracked for later phases (non-blocking):** login
  timing enumeration hardening, popover/tab ARIA polish, Phase 2 shell polish
  (notification bell replaces placeholder in P2-T8; schedule rail/week grid in
  P2-T2), manual taste/PWA installability checks.
