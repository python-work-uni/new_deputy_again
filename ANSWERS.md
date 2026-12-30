# Answers

Decision records for questions in [MAP.md](MAP.md). Each record states the
answer, rationale, evidence, and consequences. Answers supplied by the Board
through the Paperclip question interaction are quoted/summarised with their
date and interaction id.

## Q-001: Workspace and tenancy model

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
seeded demo business option, with the explicit addition that the app is
**solely for the use of one singular business**. One seeded business
(**Kestrel Pavilion**) with multiple locations, manager and employee staff
logins, no public signup, no multi-tenant/organisation switching.

**Rationale:** Board selected the recommended seeded-business option and
clarified single-business-only scope.

**Consequences:** Seed one business with two locations, areas, a manager
account and eight employee accounts; manager can add staff accounts within the
business; reject/omit any signup, tenant-creation or org-switcher routes/APIs.
No cross-business isolation layer is needed beyond server-side role/ownership
checks.

## Q-002: Payroll depth and region

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
**Australia payroll-ready calculation** (`au_payroll_ready`): AUD, configurable
pay rates, ordinary/overtime hours, weekend/public-holiday penalty rates,
allowances, 12% superannuation and PAYG withholding estimate; pay runs from
approved timesheets, payslips and CSV export. No ATO/STP lodgement or bank
payments.

**Rationale:** Board selected the recommended payroll-ready option, keeping
Payroll substantive without statutory lodgement/payment compliance.

**Consequences:** Payroll includes a pure, deterministic calculation engine
with integer cents/minutes, configured rules, seeded tax brackets labelled as
estimates, pay-run draft/finalise locking, immutable payslips and CSV export.
STP/ATO lodgement, bank payments and compliance certification are explicitly
out of scope; UI must display the "estimate only" disclaimer.

## Q-003: Tech stack and persistence

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
**Next.js + TypeScript + SQLite** (`next_sqlite`): App Router, Tailwind CSS,
SQLite local file (`node:sqlite`), server actions/API routes, seeded data,
installable PWA, Playwright E2E and node tests; self-contained with no external
accounts or keys.

**Rationale:** Board selected the recommended self-contained stack.

**Consequences:** No cloud/Supabase dependency or credentials are required;
all persistence is in a gitignored SQLite file with migrations/reset. Fonts are
self-hosted; runtime/build avoid external services. Local gate commands are
`npm run gate`, `npm run test:e2e`, `npm run db:reset`.

## Q-004: HR and module scope

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
lightweight HR option **plus team messaging and news feed**. Includes staff
profiles, employment details, roles/areas, pay rates, availability, leave
requests/balances, team channels/DMs and a manager-authored news feed;
excludes deeper HR (documents, onboarding checklists, certification/expiry
tracking, HR reporting), tasks/checklists and AI scheduling.

**Rationale:** Board selected lightweight HR and explicitly added team
messaging and news feed.

**Consequences:** Add news feed and messaging (company channels + DMs, unread
counts/filters) to scope and phases; do not add deeper HR modules, documents,
tasks or AI features.

## Q-005: PWA offline behaviour

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
**offline shell + cached schedule/timesheets, online writes**
(`cached_read_only`): installable PWA caches the app shell and most recent
schedule/timesheet data for offline viewing; clock-in/out and all edits
require a connection.

**Rationale:** Board selected the recommended read-only offline behavior.

**Consequences:** Implement manifest/icons/service-worker baseline in Phase 1
and authenticated network-first schedule/timesheet caching with offline
indicator, online-only write blocking and per-user cache clearing in Phase 5.
No offline mutation queue/sync.

## Q-006: Additional must-haves or exclusions

**Answer (Board, 2026-12-24, interaction `441db6e6-e65f-4a5c-a9bb-890a28acf35f`):**
No additional answer provided.

**Rationale:** Optional question left blank; no extra scope beyond Q-001–Q-005
and the issue description.

**Consequences:** Scope is exactly as defined in `SPEC.md`.

## Q-007: Design language and reference screens

**Answer (resolved from repository evidence, 2026-12-24):** The app uses two
related Deputy-inspired taste systems from `deputy_extract_taste/`:

- **Desktop web (any modern browser):** crisp, utilitarian, high-density light
  UI using Inter (swap for platform Segoe UI), deep plum-navy ink `#1e163c`
  (soft `#6c6a72`) on white `#ffffff`, panels `#f9f9fb`, 1px `#e0dfe5`
  hairlines, pale lavender `#f3f2fb` controls with indigo `#3d1cba` accent,
  flat `#d8d8d8` active top-bar tab (64px bar), 3px indigo active vertical-tab
  bar, mint shift blocks `#d2f8d9` with semantic 1px borders (published
  `#1f9d3a`, requested `#ba4993`, swap/alert `#af1105`), 8px radius, no pure
  black, no heavy shadows, no pill primary CTAs, no dark chrome. Type scale:
  28/34 600 page titles, 18/24 section headings, 15/20 600 card times, 14/20
  body/controls, 13/18 400 meta, 10/14 700 uppercase badges. Left rail ~14% on
  Schedule, 7-day equal-width grid, weekly "Week by Area" roster layout, top
  nav (Me, Communications, Tasks, Locations, Schedule), notification popover,
  account menu, vertical settings rail with form inputs.
- **Mobile app (PWA):** calm, bright utility with Roboto; lilac ground
  `#f3f2f7`, white `#ffffff` cards at 16px radius, plum ink `#1e163b` (soft
  `#6c6b72`, muted `#b4b3b9`, line `#e5e4ea`), royal violet accent `#3e1cb9`
  with selected tint `#ece3ff`, soft mint shift CTA fill `#d8eddc` with
  `#0c8527` ink, status pills (Approved `#31a46d` on `#f4faf6`, Pending
  `#d6aa41` on `#fffaea`), on-shift dot `#006360`, tinted category tiles
  (32px, 10px radius), floating pill bottom nav (~87% width, 52px), clock-in
  home hero with display clock 38/44 700, 7-day schedule grid with area pills
  and mint shift blocks, timesheet week cards, shift swap modal. Avoid pure
  black, warm grey grounds, heavy shadows, full-bleed dark tab bars.

**Rationale:** The user explicitly supplied `deputy_extract_taste` as the
analysed design taste of the Deputy app and website. Reference material:
`deputy_extract_taste/desktop/taste/index.html`,
`deputy_extract_taste/mobile/index.html`, the 10 desktop screenshots, and the
8-screen mobile contact sheet. Screens show: Schedule (Week by Area grid with
Open shifts row, area bands, published/locked/requested/swap states and
legend), Calendar/personal week view with weekly total, clock-in Home with
Upcoming shifts, Team/Timesheets tabs, timesheet week cards with Pending /
Approved pills, shift swap approval dialog, notifications feed, and Edit
Profile settings rail.

**Consequences:** The app must implement a responsive experience that presents
the desktop taste at desktop widths and the mobile taste (floating pill nav,
lilac ground, card system) on handset widths, including PWA installability.
Color roles, typography, radii, and component states from both taste files are
design requirements to verify visually and through markup/style tests. The
`source.png`/`source.jpg` assets are reference-only and excluded by the nested
`.gitignore` files; do not commit them.

## Q-008: Access surfaces and browser targets

**Answer (resolved from user request, 2026-12-24):** Mobile access is through
an installable Progressive Web App; desktop access is through a website usable
in any modern browser.

**Rationale:** Directly stated in the RYA-28 issue description.

**Consequences:** Ship a web manifest, icons, theme color, standalone display,
and service worker; ensure responsive layouts and touch-friendly controls; no
native mobile app or desktop wrapper. Verify in Chromium-based browsers via
Playwright, with standards-based markup and no browser-specific APIs required.

## Q-009: Payroll-ready calculation defaults

**Answer (Factory Lead planning default, proposed for Board approval with the
Phase 1 plan, 2026-12-24):** `Australia/Sydney` timezone, AUD integer cents,
integer minutes; daily overtime threshold 8h, overtime multiplier 1.5×;
penalty multipliers weekday 1.0, Saturday 1.25, Sunday 1.5, public holiday
2.5; superannuation 12% of ordinary-time earnings (excluding overtime and
manual allowances); PAYG withholding estimate via annualised 2025–26 resident
tax brackets ($18,200/16%, $45,000/30% + $4,288, $135,000/37% + $31,288,
$190,000/45% + $51,638) plus 2% Medicare levy, clearly labelled as an estimate;
allowances add to gross/taxable, deductions reduce net post-tax; finalised pay
runs snapshot values and lock included timesheets.

**Rationale:** Board chose Australia payroll-ready calculation without
statutory compliance; these defaults are deterministic, testable and editable
for super/penalty/overtime rules, and the spec freezes the exact formulas so
Acceptance and Verifier can grade golden vectors consistently.

**Consequences:** Implement pure calculation modules with golden-vector tests
for weekday/Saturday/Sunday/public-holiday/overtime/overnight cases. No
statutory certification, STP or payments; UI carries disclaimer.

## Q-010: Seed demo workspace and credentials

**Answer (Factory Lead planning default, proposed for Board approval with the
Phase 1 plan, 2026-12-24):** App brand **harbourline**; single seeded business
**Kestrel Pavilion** (`Australia/Sydney`, AUD, Monday week start) with
locations **Kestrel Pavilion** and **North Quay** and areas Floor Lead
(`#40406d`), Guest Desk (`#1f77bc`), Reception (`#108f6e`), Kitchen
(`#ba4993`); manager `maya@kestrel.test` and employees
`owen@kestrel.test`, `tessa@kestrel.test`, `liam@kestrel.test`,
`sora@kestrel.test`, `nadia@kestrel.test`, `rianna@kestrel.test`,
`vincent@kestrel.test`, `elizabeth@kestrel.test`; all seeded passwords
`demo1234` (hashed in SQLite, documented in README); seeded sample shifts,
timesheets, leave, news, Team channel messages and a DM; leave balances annual
20 / sick 10 days for full-time and part-time, 0 for casual.

**Rationale:** Needed to make a single-business demo app immediately usable and
testable with deterministic accounts, while matching names/colours from the
provided taste reference.

**Consequences:** Seed/reset must reproduce this baseline idempotently; no
public signup; README documents credentials; demo credentials are local test
data, not production secrets.

## Q-011: Cloudflare hosting and deployment decisions

**Answer (Board, 2026-12-25, RYA-52 interaction
`4f40ac53-84d4-407f-8617-7bfdd6578d99`):**

- **Hosting approach:** Cloudflare **Workers + Cloudflare D1** (Next.js via
  vinext).
- **Plan/billing:** **Workers Free only** — no monthly charge.
- **Hostname:** `digipark.workers.dev` (Worker named `digipark` on Cloudflare's
  free `*.workers.dev`; exact URL uses the account's workers.dev subdomain and
  is confirmed after the account connection).
- **Production data:** **Fresh production DB with a private manager account**
  — no demo seed/`demo1234` accounts; migrations + one-time private manager
  bootstrap. No existing local `data/harbourline.db` migration was requested.
- **Deployment authority:** **Push + auto-deploy after independent verifier
  PASS**; this also approves amending the earlier local-only repo/SPEC policy
  for that pipeline. Other releases/secrets handling still follow explicit
  Board/security gates.

**Consequences:** Phase 7 migrates the data layer to an async portable
SQL/D1 interface, adds vinext Workers build/config, clean production bootstrap
and `/api/health`, and a gated GitHub Actions deploy workflow with smoke check
and rollback runbook. Live provisioning/deploy waits on the pending Connect
Cloudflare card (or a scoped API token supplied via secure entry). Local
development/tests remain on Node `node:sqlite`.

## Q-012: Employee Home clock card refinement (RYA-62)

**Answer (Board, 2026-12-26, RYA-62 interaction
`0acebcf9-3a81-402f-a59a-049ceebae820`):**

- **Scheduled-today display:** Show **role/position + time interval only**
  (e.g. `7D, 11:00 am – 7:00 pm`), keeping the existing `Clock in` button;
  do not add the reference image's "Starting in…" line, chevron/ellipsis
  menu, or green `Start shift` button.
- **Multiple shifts today:** Automatically use the **earliest-starting**
  published shift scheduled today.
- **Unscheduled flow:** Show `Start unscheduled shift` **only when no shift is
  scheduled today** (above it: `No scheduled shifts`); activating the button
  reveals the Clock location/area form on tap.
- **Clock notes:** Remove **all clock-notes UI** from the employee Home clock
  card — both the pre-clock-in `Clock notes` field and the active-session
  `Clock notes` + `Save notes` controls. Backend notes storage/API and
  timesheet notes remain.
- **Scope:** Apply to **employee Home on both mobile and desktop**; leave
  manager Home unchanged.

**Rationale:** Direct Board answers to the five RYA-62 clarification questions.

**Consequences:** Implement AC-40/AC-41 on `factory/phase-8-home-clock-card`;
update E2E tests that asserted the superseded employee clock UI while keeping
API-level clock/notes coverage; after Independent Verifier PASS, merge/push to
`main` and deploy to Cloudflare production as the Board requested.

## Q-013: Manager mobile UI/UX parity (RYA-66)

**Answer (Board, 2026-12-26, RYA-66 interaction
`2487b19f-1a5e-43f8-8d13-9504e17aed40`):**

- **Viewport scope (`viewports` → `manager_mobile_only`):** Manager **mobile
  only** (≤767px), matching RYA-51's Phase 8 mobile scope. Manager desktop
  pages keep the existing desktop design.
- **Manager Home clock card (`clock_card` → `same_simplified_as_employees`):**
  Manager mobile Home uses the **same simplified Deputy clock card as
  employees** (AC-40 semantics: earliest scheduled shift line + `Clock in`, or
  `No scheduled shifts` + `Start unscheduled shift` reveal; no mode toggle, no
  shift select, no clock-notes UI). Desktop manager Home keeps the legacy card.
- **Manager navigation (`navigation` → `four_tabs_drawer_and_home`):** Same
  **4-tab floating pill** (Home, Team, Schedule, Timesheets) with Payroll,
  Staff, Settings, Leave, Availability, Calendar and Preferences in the
  Deputy account drawer, plus manager links/cards on Home.
- **Screens to convert (`manager_screens` → `all_manager_routes`):** **All
  manager mobile routes** — Home, Schedule, Timesheets, Team, Payroll, Staff,
  Settings, Leave, Availability, Calendar, Notifications, Profile, Shift
  details and Payslip — converted to the Deputy mobile UI while preserving
  manager functionality.
- **Theme/festive preferences (`theme_festive` → `yes_same_preferences`):**
  Managers get the **same dark mode / device-timezone / Snow / Lights
  preferences** as employees (same localStorage preference store), with
  festive overlays and dark canvas on manager mobile.

**Rationale:** Direct Board answers to the five RYA-66 clarification
questions; the user also confirmed continuation after linking the
`new_deputy_again` project.

**Consequences:** Implement AC-42..AC-46 in two phases — Phase 9 (manager
mobile Deputy shell, navigation, Preferences/theme/festive, Home + simplified
clock card, Schedule/Timesheets/Team/shift details) and Phase 10 (Payroll,
Staff, Settings, Leave, Availability, Calendar, Notifications, Profile,
Payslip/upcoming/available + regression/release). Broaden the mobile Deputy
CSS scope from `.hl-app--employee` to manager mobile too while keeping every
Deputy rule inside `@media (max-width: 767px)` so desktop manager is
unchanged; update the superseded manager-mobile legacy assertions
(`e2e/06-mobile-shell.spec.ts`, mobile case of
`e2e/31-phase8-home-clock-card.spec.ts`) without weakening coverage. No
server/API/schema/RBAC changes are required.

## Q-014: Production staff onboarding and self-service account changes (RYA-78)

**Answer (Board, 2026-12-27, RYA-78 interaction
`91643816-76db-4226-b3b3-a5ead65b1c0d`):**

- **Account list (`account_list` → `table_complete`):** Provision the **24
  names in the issue table only** — 5 Manager accounts (`Group admin`:
  DigiPark, Elizabeth Petrova, Jing, Mark, Vincent) and 19 Employee accounts
  (Aneeza Jhulia Sanchez Gutierrez, Ashley Nie, Charleigh Brennan, Ching Yan
  Wong, Daniel Jessup, Elle, Gevin Chithiraanjan, Jessica Near, Kashan Ali,
  Khushi Bhandari, Nina Ng, Nycie Gracia Dushime, Pau Matabang, Qingru Xu,
  Raksha, Rianna Pereira, RYAN, Suhaina, Zyra). No rows are tagged `Archived`;
  the table is the complete list and no other names are in scope.
- **Existing production rows (`existing_accounts` →
  `reuse_rename_manager`):** Live D1 already contained `manager01@digipark.com.au`
  (manager, profile 'Manager Account') and `ryan@digipark.com.au` (employee,
  Ryan Liang). **Reuse both rows:** repurpose the manager row as **DigiPark**
  (profile name DigiPark, email `digipark@digipark.com.au`, role manager,
  password reset and old sessions revoked) and keep `ryan@digipark.com.au`
  as **RYAN** (existing profile preserved, password reset and old sessions
  revoked); create the remaining **22** accounts — **24 users total**, existing
  rows reused, nothing else added or removed.
- **Initial emails (`initial_emails` → `firstname_lower`):** Lowercase first
  name only under `@digipark.com.au` (all 24 first names are unique), e.g.
  `aneeza@digipark.com.au`, `ashley@digipark.com.au`, `digipark@digipark.com.au`,
  `ryan@digipark.com.au`.
- **Initial password (`initial_password` → `exact_Demo1234`):** Exact
  **`Demo1234`** (capital D) for all 24 listed accounts, hashed securely in
  D1, no forced change on first sign-in. This Board instruction supersedes
  the earlier "no demo1234 in production" rule for these named accounts; the
  demo seed is still never run in production and lowercase `demo1234` seed
  accounts are still never created there.
- **Future Staff-creation default (`future_staff_default` →
  `same_as_chosen`):** Normal manager Staff creation (Add staff) also gives
  new accounts the same exact initial password **`Demo1234`**, replacing the
  current lowercase `demo1234` default in code and docs. Local seeded demo
  accounts keep lowercase `demo1234` unchanged.
- **Change confirmation (`change_confirmation` →
  `inapp_dialog_current_password`):** Both password and sign-in email changes
  require the user's **current password** and an **explicit in-app
  confirmation dialog** before applying. No email-verification link or email
  delivery is added. Sign-in email is editable only before the fixed
  `@digipark.com.au` suffix (valid, case-insensitively unique, stored
  lowercase).
- **Session invalidation (`session_invalidation` → `all_sessions`):** On a
  successful password or email change, revoke **every active session on all
  devices**, clear the current cookie, redirect to `/login`, and require
  signing back in with the new details; old credentials fail and new
  credentials succeed.
- **Name fields (`name_fields` → `first_remaining_last_blank`):** First word
  = First name, remaining words = Last name, Preferred name = first word (or
  the single name); single-word names (`DigiPark`, `Elle`, `Jing`, `Mark`,
  `Raksha`, `RYAN`, `Suhaina`, `Vincent`, `Zyra`) get a **blank Last name**.
  The profile/Staff UI must render blank last names cleanly (no stray space)
  and allow saving such accounts. Existing `ryan@digipark.com.au` keeps its
  existing profile (Ryan Liang, preferred Ryan).
- **Profile defaults (`profile_defaults` → `safe_placeholders`):** Managers
  (new): Full-time, Kestrel Pavilion, Floor Lead, $0.00/hr, 20 annual / 10
  sick leave. Employees (new): Casual, Kestrel Pavilion, Reception, $0.00/hr,
  0 / 0 leave. Start date `2026-12-27` for all new accounts. Reused existing
  rows keep their existing employment fields (`manager01` retains start
  `2026-12-25`; `ryan@` retains its profile).

**Rationale:** Direct Board answers to the nine RYA-78 clarification
questions, based on the live read-only inspection of D1 `harbourline`
(2 existing users, 10 sessions) before any documentation or code was written.

**Consequences:** Implement AC-47 (self-service email/password changes with
confirmation and all-session sign-out), AC-48 (`Demo1234` Staff default and
blank last-name support), AC-49 (atomic idempotent/refusing remote D1
provisioning script for the 24 accounts with exact roles/profiles, verified
live after release), and AC-50 (regression, docs and release). Update
superseded E2E/acceptance assertions without weakening coverage; after
Independent Verifier PASS, merge/push to `main`, deploy via the approved
GitHub Actions pipeline, run remote provisioning, and verify the live 24
accounts and login/profile UX.

## Q-015: Manager schedule cost, shift areas and drag-and-drop assignment (RYA-84)

**Answer (Board, 2026-12-28, RYA-84 interaction
`5a93b57d-e798-4779-9a19-c3f9ab9dce2d`):**

- **Shift-area list and replacement (`areas_list` → `six_unique_replace`):**
  use the **six unique areas**, dropping the duplicate `Retail`:
  `Manager/Supervisor`, `Retail`, `Birthday Party`, `Reception and 7D Cinema`,
  `Guest Experience`, `7D`. They **replace** the current four seeded defaults
  (`Floor Lead`, `Guest Desk`, `Reception`, `Kitchen`) everywhere on the
  schedule. Existing seed/D1 staff and shifts are remapped deterministically:
  `Floor Lead` → `Manager/Supervisor`, `Guest Desk` → `Guest Experience`,
  `Reception` → `Reception and 7D Cinema`, `Kitchen` → `Retail`.
- **Deleting an in-use area (`area_delete` → `reassign_then_delete`):**
  deleting an area used by staff profiles and/or existing shifts opens a
  confirmation showing usage counts and asks the manager to choose another
  remaining area to move affected staff/shifts to; the move and delete happen
  atomically. Deleting an unused area asks for confirmation only. The
  implementation also moves `clock_sessions.area_id` and
  `timesheet_entries.area_id` references so no FK orphan or deletion failure
  occurs; deleting the last remaining area is rejected.
- **Area management location (`area_management_ui` →
  `schedule_inline_and_settings`):** managers can add and delete shift areas
  **directly on the manager Schedule page** (desktop and mobile), synced with
  the existing Settings → Areas screen (which adopts the same
  replacement-aware delete behavior).
- **Cost definition (`cost_definition` → `base_all_assigned`):** base
  hourly-rate estimate for all assigned shifts. Shift cost = paid hours
  `((end − start − unpaid break) / 60) × employee's current hourly rate from
  their Staff profile`. Daily cost = sum of that day's assigned shifts in the
  viewed location scope; weekly cost = sum of Monday–Sunday. Includes draft
  and published assigned shifts; excludes open/unassigned shifts; amounts in
  AUD cents rounded to cents (`Math.round` per shift, daily = sum of shift
  costs, weekly = sum of daily totals). Employee search text does not change
  totals.
- **Cost display (`cost_display` → `desktop_columns_mobile_selected`):**
  desktop manager Schedule shows each of the seven day column headers' daily
  total plus the weekly total in the toolbar/summary; manager mobile (both
  day and week views) shows the selected day's daily total and the weekly
  total. Employees never see cost.
- **Drag-and-drop devices and fallback (`drag_devices` →
  `desktop_drag_plus_fallback`):** pointer drag-and-drop on desktop manager
  Schedule (≥768px) with the left-hand active-employee list; drag onto an
  unassigned/open shift assigns immediately, drag onto a filled shift opens
  an overwrite confirmation dialog before replacing the current employee;
  plus an accessible keyboard/touch Assign fallback on desktop and manager
  mobile/touch screens with the same semantics.
- **Drop on empty grid cell (`drag_empty_cell` →
  `open_prefilled_add_shift`):** opens the existing Add shift dialog
  pre-filled with that employee, date and area (location = viewed location
  when selected); no shift is created until the manager saves the dialog.

**Rationale:** Direct Board answers to the seven RYA-84 clarification
questions after inspecting the current schedule implementation, seeded areas
and payroll/rate data model.

**Consequences:** Implement AC-51–AC-55 on the Phase 12 branch
`factory/phase-12-schedule-areas-cost-dragdrop` from `main` `1185135`:
migration `006_phase12_schedule_areas.sql` renames legacy areas in place and
adds the two missing ones; inline area management with atomic reassignment;
manager-only schedule cost summary/UI; desktop employee sidebar drag-and-drop
with overwrite confirmation/prefilled Add dialog; accessible fallback on
desktop and mobile; update existing legacy-area tests/fixtures and docs
without weakening coverage; release/deploy/migrate production D1 only after
Independent Verifier PASS and explicit Board release approval.

## Q-016: Employee strip assigned-hours counter and Digipark Sydney baseline location (RYA-95)

**Answer (Board, 2026-12-28, RYA-95 interaction
`14b1437e-c8fb-4e5e-8d69-8e788621eee3`):**

- **Week scope (`week_scope` → `viewed_week`):** the counter totals the
  **week currently shown on Schedule** (Monday–Sunday), following previous/
  next/today navigation and week URLs; it is not fixed to today's calendar
  week.
- **Hours basis (`hours_basis` → `paid_minus_break`):** each assigned shift
  counts its **scheduled time minus unpaid break**, matching the existing
  paid-duration/cost basis (e.g. 09:00–17:00 with 30-minute break = 7.50
  hrs).
- **Shift status (`shift_status` → `draft_and_published`):** **draft and
  published assigned shifts** both count; open/unassigned shifts, approved
  leave and unavailable entries never count.
- **Location filter (`location_filter` → follow filter + extra direction):**
  the counter **follows the Schedule location filter** (`All locations` totals
  all locations; selecting a location scopes to it). The Board also directed
  that **there should be only one location for now, named `Digipark Sydney`**,
  and that it should be **easy for any manager to add new location(s)** if
  needed later.
- **Overnight shifts (`overnight_shifts` → custom):** overnight shifts do not
  occur in this use case and do not need special handling. Existing paid
  duration/cross-midnight timing behavior is left unchanged and a shift is
  attributed wholly to its work date (no week-boundary splitting feature).
- **Display surface (`hours_surface` → `desktop_strip_only`):** show the
  counter **only in the desktop drag-and-drop employee strip** (right beside
  each active employee's name); mobile and accessible employee pickers stay
  unchanged.
- **Partial-hour rounding (`partial_hour_rounding` → `nearest_hundredth`):**
  round to the **nearest 0.01 hrs** and always display exactly two decimals
  with `hrs` suffix (`0.00 hrs`, `1.00 hrs`, `7.67 hrs`).

**Additional Factory Lead decisions recorded with these answers:**

- The seeded **business name remains `Kestrel Pavilion`** (editable in
  Settings → Business); only the baseline location becomes `Digipark Sydney`.
  Existing Settings → Locations manager add/edit/delete already provides an
  easy path for managers to add more locations; it is retained and covered by
  tests rather than replaced with a new UI.
- A D1-compatible forward-only migration `migrations/007_phase13_location.sql`
  consolidates existing two-location databases: moves references from legacy
  `North Quay` to the primary baseline location across `employee_profiles`,
  `shifts`, `clock_sessions`, `timesheet_entries` and `shift_offers`, renames
  the primary location to `Digipark Sydney` in place (preserving id/address/
  state), deletes only legacy `North Quay`, and preserves manager-created
  custom locations/areas; safe on fresh empty and already-consolidated DBs.

**Rationale:** Direct Board answers to the seven RYA-95 clarification
questions after inspecting the Phase 12 schedule implementation, location
filter scope, location schema/APIs/Settings UI, baseline seed/bootstrap/
provisioning code, and a read-only production D1 probe confirming two
baseline locations (`Kestrel Pavilion` id 1 with all 24 provisioned profiles;
`North Quay` id 2 unreferenced).

**Consequences:** Implement AC-56–AC-58 on the Phase 13 branch
`factory/phase-13-hours-counter-digipark-sydney` from `main` `b4091a3`:
desktop manager strip hours counter (viewed week, paid duration minus break,
draft+published assigned, location-scoped, nearest-0.01 `X.XX hrs`, live
updates); single `Digipark Sydney` baseline location across seed, bootstrap,
provisioning and migration 007; retained tested manager add/edit/delete
locations; update all superseded two-location tests/fixtures/docs without
weakening; release/deploy/migrate production D1 only after Independent
Verifier PASS and explicit Board release approval.

## Q-017: Pay Categories page, default categories and mass employee assignment (RYA-99)

**Answer (Board, 2026-12-30, RYA-99 interaction
`2bc7015d-7aac-4fd9-a4ed-7967243e966b`):**

- **Default category names (`default_names` → `corrected_names`):** exact
  display names are **`Casual`**, **`Part-time(Employees)`** (typo
  `employess` corrected, no space before parentheses) and
  **`Part-time(Managers)`**.
- **Day rate fields (`rate_fields` → `normal_sunday_public_holiday`):** each
  pay category stores/applies exactly three AUD hourly rates — **Normal
  (weekday; Saturday uses Normal)**, **Sunday**, and **Public holiday**. No
  separate Saturday rate and no per-category overtime fields.
- **Default rates (`default_rates` → `casual_confirmed_others_zero`):**
  `Casual` = **$33.05/hr Normal**, **$46.00/hr Sunday**, **$72.00/hr Public
  holiday** (3305/4600/7200 cents); `Part-time(Employees)` and
  `Part-time(Managers)` = **$0.00/$0.00/$0.00** placeholders until managers
  edit them.
- **Payroll integration (`payroll_integration` →
  `category_rates_drive_pay`):** for assigned employees, category rates drive
  **both Payroll and Schedule cost directly** instead of the global day
  multipliers (Normal/Sunday/Public holiday; Saturday uses Normal; existing
  global overtime threshold/multiplier still applies on top of the day's
  category rate; super/PAYG rules unchanged). Employees without a category
  keep today's hourly rate × global multipliers behavior.
- **Staff rate edits (`staff_rate_edit` → `category_is_source_of_truth`):**
  the category is the **source of truth** for an assigned employee's Normal
  hourly rate: assigning sets/displays their hourly rate from the category
  Normal rate, editing the category updates all assigned employees
  immediately, and Staff shows the category plus derived rate (read-only/
  disabled rate editing while assigned). Changing an assigned rate means
  editing the category or unassigning the employee; uncategorized staff keep
  editable individual hourly rates.
- **Membership (`assignment_cardinality` → `one_category_per_employee`):**
  **one category per employee**; assigning an employee elsewhere moves them.
  The ticked employee list for a category defines its members (saving can
  assign selected employees and unassign unticked members).
- **Initial assignment (`initial_assignment` → `no_auto_assignment`):**
  seed/local reset, fresh bootstrap and existing/production migration create
  the three categories only and **leave all existing staff unassigned** with
  unchanged hourly rates; managers tick employees on the Pay Category page.
- **Deletion (`category_delete` → `delete_with_reassign_or_unassign`):**
  managers can delete categories with confirmation; deleting an in-use
  category requires choosing a **replacement category** or explicitly
  **leaving affected employees unassigned**, with reassignment/delete
  performed atomically. Deleting the last remaining category is rejected.
- **Schedule cost (`schedule_cost` → `use_category_day_rates`):** manager
  Schedule daily/weekly cost uses the assigned employee's category day rate
  for each shift's day type (Public holiday > Sunday > Normal; Saturday =
  Normal). Uncategorized employees keep the existing normal-rate estimate.
- **Page placement (`page_placement` → `standalone_manager_page`):** a
  standalone **manager-only `/pay-categories` page** linked in manager
  desktop navigation and manager mobile account menu/drawer; employees and
  unauthenticated users remain forbidden; works at 1280px and 390px.

**Rationale:** Direct Board answers to the ten RYA-99 clarification questions
after inspecting the current Staff hourly-rate field/API, Payroll global day
multipliers and payslip snapshots, Schedule cost calculation, manager
navigation/Settings UI, seed/bootstrap/provisioning and migrations 001–007.
The user's motivation was avoiding manual per-person hourly-wage edits and
managing Casual/Part-time pay rates (Normal, Sunday, Public holiday) by
category with mass employee assignment.

**Consequences:** Implement AC-59–AC-63 on the Phase 14 branch
`factory/phase-14-pay-categories` from `main` `be1fc01`: add
`pay_categories` plus nullable `employee_profiles.pay_category_id` and
D1-compatible forward-only `migrations/008_phase14_pay_categories.sql`
(create table/column/index; insert the three defaults only when a baseline
business exists; fresh empty schema inserts zero categories); seed/bootstrap
create the three defaults with all staff unassigned; manager-only
`/api/pay-categories` list/create/update/exact-list assignment/delete-with-
replacement-or-unassign, Staff API/category sync and read-only Staff rate
behavior, and the manager-only `/pay-categories` desktop+mobile UI with
mass-assignment checklist; category day rates in Schedule cost and Payroll
(including payslip lines/draft preview) while preserving uncategorized
`$30/hr` golden behavior and finalised payslip immutability; update/add
Node/Playwright tests and docs without weakening coverage; release/deploy/
migrate production D1 only after Independent Verifier PASS and explicit Board
release approval.

## Q-018: Schedule page week templates, copy previous week, one-click clone, draft pruning and publish safeguard (RYA-104)

**Answer (Board request 2026-12-30 + Factory Lead pinned planning defaults
for Zone 1 approval):**

- **Template storage and defaults:** one global persisted Default Week
  Template stored in `week_template_slots` (per-area rows with
  `start_time`/`end_time`/`break_minutes`/`active_days` Mon–Sun; multiple
  slots per area; no template notes/location/status). Seed/bootstrap and D1
  migration `009_phase15_week_shift_templates.sql` create six editable default
  slots: Manager/Supervisor 09:00–17:00 break 30 Mon–Fri; Retail 09:00–17:00
  break 30 Mon–Sun; Birthday Party 10:00–16:00 break 0 Fri–Sun; Reception and
  7D Cinema, Guest Experience and 7D each 09:00–17:00 break 30 Mon–Sun.
  Existing custom areas/data are preserved and receive no seeded slots; fresh
  empty schemas insert no rows.
- **Template API/UI:** manager-only `/api/week-template` GET/POST and
  `/api/week-template/{id}` PATCH/DELETE (`activeDays` weekday-name arrays;
  validation `400`, missing `404`, RBAC `401/403`, `{ error }`). Week template
  dialog reachable from the manager Schedule toolbar and Manage shift areas
  panel on desktop and manager mobile.
- **Load default shifts:** explicit manager-only
  `POST /api/schedule/load-defaults` (`{ weekStart, locationId }`) creating
  unassigned draft shifts (`notes: ""`) for active weekdays at the target
  location, skipping slots already matched by date+area+time+break, atomic
  batch, 200 created/skipped counts; no shifts are auto-created by week
  navigation. UI uses the active location, or the first/default location when
  `All locations` is selected; toolbar button always visible plus empty-week
  banner when the viewed scope has no shifts.
- **Copy previous week:** manager-only `POST /api/schedule/copy-week`
  (`{ weekStart, locationId, mode: "slots" | "assigned" }`) copies the
  previous week at the target location +7 days as drafts preserving fields and
  notes, skipping target exact slots. `slots` (default/recommended) copies all
  unassigned; `assigned` retains an employee only if active, not on approved
  leave at the target date and free of hard conflicts with existing or
  same-request copies, otherwise leaves the copy unassigned and reports the
  reason. Confirm dialog before any write; summary status after.
- **One-click clone:** manager-only `POST /api/shifts/{id}/clone` copies same
  date/area/location/time/break/notes as an unassigned `draft`
  (`employeeId: null`, `status: "draft"`) without conflict/notification,
  regardless of source assignment/status/linked timesheets. Every desktop and
  manager-mobile shift card has one-click Copy; optional "Copy to other
  days…" picker is deferred/out of scope for this phase.
- **Draft cards and pruning:** unassigned drafts are lighter/dashed empty-slot
  cards with `data-empty-slot="true"` and badge while retaining existing
  Open text/attributes. Manager schedule responses include
  `hasLinkedTimesheets`; draft cards with no linked timesheet expose one-click
  Delete calling existing DELETE; published cards keep Edit-dialog delete
  protection. Compact no-wrap desktop actions; manager mobile actions are
  >=40px targets with no horizontal overflow at 390px; card body/Edit opens
  Edit dialog on desktop.
- **Publish-all safeguard:** `POST /api/shifts/publish-all` gets `mode`
  `"assigned"` (safe default when omitted), `"assigned_and_delete_unassigned"`
  and `"all"`, atomic all-or-nothing with count fields. UI publishes
  immediately only when no unassigned drafts exist; otherwise opens a
  confirmation dialog showing assigned/unassigned counts with three radio
  options defaulting to Publish assigned shifts only, plus Cancel/Escape
  no-op. Unassigned drafts only become public Open shifts under explicit
  `"all"`.
- **Location scope/atomicity/security:** all new APIs are manager-only
  server-side (`401`/`403`, `{ error }`), parameterised SQL, async SQL
  `batch()` atomic writes, D1-compatible forward-only migration 009, no
  Node-only modules on the Worker path; service worker does not cache/queue
  new mutations and offline failures show `role="alert"` with no replay.
  Existing AC-1–AC-63 behavior/tests remain green, with superseded assertions
  updated without weakening/skipping.

**Rationale:** The Board's RYA-104 request specifies the required workflow and
constraints but leaves the exact seeded template values, API shapes, duplicate/
conflict handling and optional picker to planning. These defaults follow
existing repository conventions (Monday-first week bounds, active-location/
first-location fallback for `All locations`, async SQL batch atomicity,
manager-only `{ error }` routes, accessible Modal/dialog patterns, and
existing shift-time validation). They are recorded as proposed decisions for
explicit Board sign-off at the Zone 1 gate before any Zone 2 work starts.

**Evidence:** RYA-104 issue description (2026-12-30); `SPEC.md` AC-64–AC-69;
existing code patterns in `src/lib/schedule-store.ts`, `src/lib/rostering.ts`,
`src/lib/store.ts`, `src/lib/seed.ts`, `src/lib/bootstrap.ts`,
`src/migrations/008_phase14_pay_categories.sql` and
`src/components/ScheduleClient.tsx` / `Modal.tsx` / `ShiftDialog.tsx`.

**Consequences:** Implement Phase 15 (AC-64–AC-69) on branch
`factory/phase-15-schedule-ux` from `main` `387b2e3`: add
`migrations/009_phase15_week_shift_templates.sql`, template/load/copy/clone
manager APIs and Schedule UI/dialogs, empty-slot/draft actions, publish-all
modes/dialog, Node/Playwright coverage and docs; verification/release behind
Independent Verifier PASS and explicit Board release approval.

**Revisit when:** Board rejects or changes any pinned default/API/UI behavior
at Zone 1 approval, or a later schedule requirement introduces named/
location-specific templates, template notes, or the optional multi-day copy
picker.
