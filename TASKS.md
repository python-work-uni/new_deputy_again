# Project tasks

## Current phase

**Phase 15 — Schedule UX: Default Week Template, copy previous week, one-click
clone, draft pruning and publish-all safeguard (RYA-104)** — COMPLETE.
Branch `factory/phase-15-schedule-ux` from `main` `387b2e3` (which includes the
released Phase 14 record and migration 008); planning commit `d6a7c8e`,
acceptance contract + red tests `f26c337`, implementation `c161a33`,
test-only fixture corrections `b9a24bf`; RYA-105 → RYA-106 → RYA-107
Independent Verifier PASS + PR-readiness merge-ready
(`.pipeline/verify-b9a24bf.md`, AC-64–AC-69 + cumulative regression AC-1..AC-63,
0 open findings, 2 non-blocking advisories A1–A2, 0 verify ⇄ fix rounds used
of 3; 147/147 Node tests, 184/184 Playwright E2E). Board accepted the Zone 1
plan and pinned defaults (`ANSWERS.md` Q-018) via interaction
`813a28d6-417d-4dfb-ae69-7200c667296e` (accepted 2026-12-30T10:46:34Z) and
approved the release gate via interaction
`1119596d-1678-4328-95bc-91b7c17a0093` (accepted 2026-12-30T12:27:06Z).
Docs PASS record `ff18833` pushed to `main` (`387b2e3..ff18833`); GitHub
Actions deploy run `52749882006` green after re-run (attempt 2: gate →
remote D1 migration `009_phase15_week_shift_templates` applied
`2026-12-30T12:32:11.830Z` → build/deploy `digipark` → `smoke:live`).
Read-only D1 verification: migrations 001–009 recorded, exactly the six
expected default `week_template_slots` (Manager/Supervisor Mon–Fri,
Birthday Party Fri–Sun, other four baseline areas Mon–Sun; times/breaks
exact), schema columns and index `idx_week_template_slots_area`, 6 baseline
areas, 1 location `Digipark Sydney`, 3 pay categories, 24 active profiles,
3 pre-existing 2026-12-29 shifts (ids 34–36) preserved, 0 timesheet/clock/
offer/pay-run rows, 0 leftover test areas/locations/shifts, 2 pre-existing
manager sessions (`33`, `71`) preserved. Live HTTP API (16 checks) and desktop
1280×800 + manager mobile 390×844 UI (16 checks) verification on
`https://digipark.digipark.workers.dev` passed (RBAC 401/403, template
CRUD/validation, load/copy dedupe+conflict summary, clone-as-unassigned-draft,
draft quick delete, publish-all modes/counts/default assigned-only, mobile
≥40px targets/no overflow, employee control privacy) and cleaned up
restoring baseline. Remaining human follow-up: subjective visual, keyboard
and screen-reader review.

**Phase 14 — Manager-only Pay Categories page, default categories and mass
employee assignment (RYA-99)** — COMPLETE. Branch
`factory/phase-14-pay-categories` from `main` `be1fc01` + planning commits
`bd9e9b2`/`97da1c2`; acceptance contract + red tests `a58bd2f`,
implementation `906d6ec` (24 files, +2053/-61), Board-approved test-only
fixture corrections `13fdbc1`; RYA-100 → RYA-101 → RYA-102 Independent
Verifier PASS + PR-readiness merge-ready (`.pipeline/verify-13fdbc1.md`,
AC-59–AC-63 + cumulative regression AC-1..AC-58, 0 open findings, 2
non-blocking advisories A1–A2, 0 verify ⇄ fix rounds used of 3; 123/123 Node
tests, 177/177 Playwright E2E). Board answered all ten clarification
questions on 2026-12-30 (interaction `2bc7015d-7aac-4fd9-a4ed-7967243e966b`,
`ANSWERS.md` Q-017); `SPEC.md` AC-59–AC-63, `ROADMAP.md` Phase 14 and
`TASKS.md` P14-T1..P14-T5 are committed. Board approved the Zone 1 plan
(interaction `2e442344-d45d-4e87-a5fd-e547110fbf46`, accepted
2026-12-30T07:37:30Z) and approved the release gate (interaction
`c8599721-3272-441c-b993-9fd6cd67110e`, accepted 2026-12-30T08:54:14Z).
Docs PASS record `ab24253` pushed to `main` (`be1fc01..ab24253`); GitHub
Actions deploy run `52715989091` green (gate → remote D1 migration
`008_phase14_pay_categories` applied `2026-12-30T08:57:20.459Z` →
build/deploy `digipark` → `smoke:live`). Read-only D1 verification:
migrations 001–008 recorded, exactly 3 default categories (`Casual`
3305/4600/7200, `Part-time(Employees)` 0/0/0, `Part-time(Managers)`
0/0/0), 24 profiles all unassigned (`pay_category_id` null, 0 orphaned),
4 pre-existing `$33.05` staff rates and 3 pre-existing 2026-12-29 shifts
preserved unchanged, 0 timesheets/pay runs/clock sessions, 2 pre-existing
manager sessions (`33`, `71`) preserved. Live HTTP API (23 checks) and
desktop 1280×800 + manager mobile 390×844 UI (13 checks) verification on
`https://digipark.digipark.workers.dev` passed (CRUD/validation/RBAC/mass
assignment/delete replacement-or-unassign, Staff derived rate, Schedule
category weekday/PH/Sunday costs `$264.40`/`$576.00`/`$368.00` weekly
`$1,208.40`, draft payroll preview, mobile viewport/no overflow, employee
redirects) and cleaned up restoring the exact 3 defaults, 24 unassigned
staff with original rates, and baseline row counts/sessions. Remaining
human follow-up: subjective visual/keyboard/screen-reader review.

**Phase 13 — Employee strip assigned-hours counter and single Digipark Sydney
baseline (RYA-95)** — COMPLETE. Branch
`factory/phase-13-hours-counter-digipark-sydney` from `main` `b4091a3` +
planning commits `66e4cfe`/`31c9fa6`; acceptance contract + red tests
`1b63b03`, implementation `8dfaaff`; RYA-96 → RYA-97 → RYA-98 Independent
Verifier PASS + PR-readiness merge-ready (`.pipeline/verify-8dfaaff.md`,
0 open findings, 2 non-blocking advisories A1–A2, 0 verify ⇄ fix rounds
used of 3). Board answered all seven clarification questions on 2026-12-28
(interaction `14b1437e-c8fb-4e5e-8d69-8e788621eee3`, `ANSWERS.md` Q-016); the
location-filter answer additionally directed one baseline location
`Digipark Sydney` with manager-addable locations retained. Board approved the
Zone 1 plan (interaction `e7184633-c0c2-4d6e-ada4-cd7351fa0f04`, accepted
2026-12-28T11:20:13Z) and approved the release gate (interaction
`be3feba2-2a19-4257-9c35-0bbe6141eebc`, accepted 2026-12-28T12:42:32Z).
Docs PASS record `297941e` fast-forwarded into `main` (`b4091a3..297941e`)
and pushed; GitHub Actions deploy run `52297571591` green (gate → remote D1
migration `007_phase13_location` applied → build/deploy `digipark` → smoke).
Read-only D1 verification: migrations 001–007 recorded, exactly one location
`Digipark Sydney` id 1 at `1 Harbour Esplanade`/`NSW`, 24 users/profiles
exact manifest alignment (0 mismatches, all primary_location_id 1), 6 areas,
0 shifts/clock/timesheet/offers, 0 orphaned location references. Live HTTP
API (20 checks) and desktop 1280×800 + employee desktop + manager mobile
390×844 UI (22 checks) verification on `https://digipark.digipark.workers.dev`
passed (exact `7.50`/`1.00`/`0.00`/`7.67 hrs` counters, location filter,
search ignored, week navigation, reload persistence, no overflow, employee/
mobile surface guards, Settings → Locations add/edit/in-use 409/unused delete
on desktop + mobile) and was cleaned up restoring the single `Digipark
Sydney` baseline and 1 pre-existing active session. Remaining human follow-up:
subjective visual/keyboard/screen-reader review. Unverified side-branch
commit `b57c57c` on `factory/phase-13-employee-hours-counter` (hours counter
only, tests labelled RYA-93) remains preserved and excluded.

**Phase 12 — Manager schedule cost, configurable shift areas and drag-and-drop
assignment (RYA-84)** — COMPLETE. Branch
`factory/phase-12-schedule-areas-cost-dragdrop` from `main` `1185135` +
planning commits `1578498`/`2f0fa29`; acceptance contract + red tests
`c75dd42`, implementation `029caa6`; RYA-85 → RYA-86 → RYA-87 Independent
Verifier PASS + PR-readiness merge-ready (`.pipeline/verify-029caa6.md`,
0 open findings, 2 non-blocking advisories A1–A2, 0 verify ⇄ fix rounds
used of 3). Board answered all seven clarification questions on 2026-12-28
(interaction `5a93b57d-e798-4779-9a19-c3f9ab9dce2d`, `ANSWERS.md` Q-015),
approved the Zone 1 plan (interaction `0458b0e1-930c-4bc4-9587-40e670f5a7e5`,
accepted 2026-12-28) and approved the release gate (interaction
`4f76ebe5-8107-4f5f-befb-357174451232`, accepted 2026-12-28T02:32:14Z).
Docs PASS record `69c6073` fast-forwarded into `main` (`1185135..69c6073`)
and pushed; GitHub Actions deploy run `52210276015` green (gate → remote D1
migration `006_phase12_schedule_areas` → build/deploy `digipark` → smoke).
Read-only D1 verification: migration 006 recorded, exact six default areas
with expected ids/colours, 24 users/profiles aligned to the manifest
(5 managers / 19 employees), 1 pre-existing draft shift intact, 0 orphaned
area references. Live HTTP (24 checks) and desktop 1280×800 + mobile 390×844
UI (18 checks) verification on `https://digipark.digipark.workers.dev`
passed and was cleaned up with the six default areas restored. Remaining
human follow-up: subjective handset/desktop visual, drag feedback, keyboard
and screen-reader review.

**Phase 11 — Production staff onboarding and confirmed self-service account
changes (RYA-78)** — COMPLETE. Branch
`factory/phase-11-account-onboarding-profile-changes` from `main` `6aabf52`
(Zone 1 plan approved via interaction `316fe96e-0f2c-45c7-968a-53652c00f723`;
all nine Board answers recorded in `ANSWERS.md` Q-014, interaction
`91643816-76db-4226-b3b3-a5ead65b1c0d`); acceptance contract + red tests
`1652466`, implementation `f541211`, approved test-only assertion-order
correction `0341502`; RYA-81 Independent Verifier PASS + PR-readiness
merge-ready (`.pipeline/verify-0341502.md`, 0 open findings, 4 non-blocking
advisories A1–A4, 0 verify ⇄ fix rounds used of 3). Docs PASS record
`20b2e12` merged/pushed to `main`; GitHub Actions deploy run `52113420458`
green (gate → remote D1 migrations → build/deploy `digipark` → `smoke check
digipark`); one-time production D1 provisioning completed via `npm run
provision:staff -- --remote` (24 accounts: 5 managers / 19 employees, 22
created, 2 reused; second run refused with zero changes); read-only D1
verification confirmed exact 24 active accounts/profiles, `manager01@` gone,
DigiPark/RYAN reused, 0 active pre-provisioning sessions; live
`https://digipark.digipark.workers.dev` health/login/PWA, manager
`digipark@digipark.com.au` + employee `elle@digipark.com.au` `Demo1234`
sign-in and `/profile` confirmation/cancel/confirm email+password round-trip
checks passed. Remaining human follow-up: subjective handset/desktop visual,
keyboard and screen-reader review.

**Phase 10 — Manager mobile management routes and regression (RYA-66)** —
COMPLETE (final phase of the approved RYA-66 plan; RYA-66 closes here). Branch
`factory/phase-10-manager-mobile-admin` from Phase 9 released `main` `ae274d5`;
acceptance contract + red tests `ed8151a`, implementation `79437a5`,
authorized super arithmetic correction `e4bf96b`; RYA-76 Independent Verifier
PASS + PR-readiness merge-ready (`.pipeline/verify-e4bf96b.md`, 0 open
findings, 3 non-blocking advisories A1–A3, 0 verify ⇄ fix rounds used of 3).
Docs PASS record `293e3c4` merged/pushed to `main`; GitHub Actions deploy run
`51969303773` green (gate → remote D1 migrations → build/deploy `digipark` →
`smoke check digipark`); live at `https://digipark.digipark.workers.dev`
(health/login/redirect/PWA + standalone `smoke:live` passed). Manual
handset/desktop visual validation remains a human follow-up.

**Phase 9 — Manager mobile Deputy shell, Home and shared tabs (RYA-66)** —
COMPLETE. Board accepted the Zone 1 plan on 2026-12-26 (interaction
`9197c55d-6d3d-422c-8017-36b661fe77c0`; answers to the five clarification
questions are recorded in `ANSWERS.md` Q-013, interaction
`2487b19f-1a5e-43f8-8d13-9504e17aed40`). Branch
`factory/phase-9-manager-mobile-shell` from `main` `20da034`; planning
`20da034`, acceptance `401928a` (+ corrections `43f7817`, `ea1f902`),
implementation `27443c5`, fix round 1 `c1f00fe`; RYA-73 Independent Verifier
PASS (`.pipeline/verify-c1f00fe.md`, 0 open findings, 1 verify ⇄ fix round used
of 3). Docs PASS record `61c4580` merged/pushed to `main`; GitHub Actions deploy
run `51953541798` green (gate → remote D1 migrations → build/deploy `digipark` →
live `smoke:live`); live at `https://digipark.digipark.workers.dev`. Phase 10
(remaining manager mobile routes + regression) is unblocked to start.

**Phase 8 — Employee Home clock card refinement (RYA-62)** — COMPLETE.
Board answered all five clarification questions on 2026-12-26 via interaction
`0acebcf9-3a81-402f-a59a-049ceebae820` (recorded in `ANSWERS.md` Q-012):
role+time only keeping `Clock in`, auto-use earliest shift, unscheduled flow
only when no shift with button revealing the form, remove all clock-notes UI
from the employee card, scope employee Home mobile+desktop with manager Home
unchanged. Planning `bd4d9c4`, acceptance `e1c6a91`, implementation `8a99565`;
RYA-65 Independent Verifier PASS (`.pipeline/verify-8a99565.md`, 0 open
findings). Docs PASS record `035b0e5` merged/pushed to `main`; GitHub Actions
deploy run `51860618677` green (gate → migrations → build/deploy `digipark` →
live smoke); live at `https://digipark.digipark.workers.dev`.

**Phase 7 — Cloudflare Workers + D1 hosting, clean production bootstrap and automated deployment**
(implementation verified PASS 2026-12-26 at `0d8b002`; phase branch
`factory/phase-7-cloudflare-hosting` from merged `origin/main` `ba9c801`
including RYA-51 / PR #2). Acceptance → Implement → Independent Verify chain
completed under RYA-52 (RYA-53/56 → RYA-54/57 → RYA-55/58; PASS round 2).
Release completed 2026-12-26: PR-readiness PASS at `eaecb86`; live at
`https://digipark.digipark.workers.dev`; release-hardening fix round RYA-60/61
independently verified PASS at `2d9fe72` and auto-deployed green (GitHub
Actions run `51800729538`).

**Phase 6 note (out-of-band enhancement):** RYA-51 "Implement Deputy employee
mobile UI/UX findings" ran on `factory/phase-6-deputy-uiux` from verified
Phase 5 `f78f9a8`, passed independent verification, and merged as PR #2
(`ba9c801`). It did not change the Phase 1–5 roadmap phases or AC-1..AC-35.

**Phase 5 — Team messaging, news feed, offline PWA, dashboard and accessibility polish**
(completed 2026-12-25 after Phase 4 verified PASS; executed on phase branch
`factory/phase-5-team-offline-polish` from Phase 4 branch HEAD on
`factory/phase-4-payroll`).

**Phase 1 status:** VERIFIED PASS at commit `cdf4251` on
`factory/phase-1-foundation` (Independent Verifier report
`.pipeline/verify-cdf4251.md`; RYA-29 → RYA-30 → RYA-31). Covers AC-1..AC-8,
AC-33, AC-34. Docs hygiene follow-ups: `37a03e7` (generated `AGENTS.md` block),
`0f6e477` (Phase 1 completion + Phase 2 tasks).

**Phase 2 status:** VERIFIED PASS at commit `ae4d949` on
`factory/phase-2-rostering` (Independent Verifier round-2 report
`.pipeline/verify-ae4d949.md`; RYA-32 → RYA-33 → RYA-34 FAIL → RYA-35
acceptance correction → RYA-36 fix round 1 → RYA-37 PASS). Covers AC-9..AC-18
plus Phase 1 regression; 0 open findings, 0 gaps. 1 verify ⇄ fix round used of
the 3-round cap. Board approved `SPEC.md` and the roadmap/Phase 1 plan on
2026-12-24 via interaction `52acfc60-b1bd-42b0-a1d2-892f861b61ef`.
Advisories (non-blocking): assigned-shift UI Duplicate button surfaces AC-11
overlap for same-slot copies (open shifts duplicate; API overrides supported);
manual taste review remains manual.

**Phase 3 status:** VERIFIED PASS at commit `60eaaf0` on
`factory/phase-3-timesheets` (Independent Verifier round-2 report
`.pipeline/verify-60eaaf0.md`; RYA-38 → RYA-39 → RYA-40 FAIL → RYA-41
acceptance correction → RYA-42 fix round 1 → RYA-43 PASS). Covers AC-19..AC-23
plus Phase 1/2 regression; 0 open findings, 0 gaps. 1 verify ⇄ fix round used
of the 3-round cap. Round-1 findings resolved: forced-60s/min-1 sub-minute
clock-out bypass removed (payable = duration − breaks, consistent variance) and
explicit `End date` controls added to edit/manual-entry dialogs for overnight
entries. Non-blocking advisories: manual subjective taste review remains manual.

**Phase 4 status:** VERIFIED PASS at commit `d72d051` on
`factory/phase-4-payroll` (Independent Verifier report
`.pipeline/verify-d72d051.md`; RYA-44 → RYA-45 → RYA-46 PASS, 0 verify ⇄ fix
rounds used of the 3-round cap). Covers AC-24..AC-28 plus Phase 1–3 regression;
0 open findings, 0 gaps. Board-authorized acceptance correction `d72d051`
aligned three contradictory test expectations (frozen adjustment count, Tessa
draft preview net, CSV export content-type assertion) with no production-code
change; verifier confirmed them spec-correct. Non-blocking advisories: manual
subjective taste/print/CSV-spreadsheet review remains manual; `getPeriodDays`
relies on API calendar-date validation; adjustments-only employees may appear
in drafts with zero minutes; settings/holiday edits apply on next
Recalculate/refetch; PAYG/superannuation remain estimates only.

**Phase 5 status:** VERIFIED PASS at commit `f78f9a8` on
`factory/phase-5-team-offline-polish` (Independent Verifier report
`.pipeline/verify-f78f9a8.md`; RYA-47 → RYA-48 → RYA-49 PASS, 0 verify ⇄ fix
rounds used of the 3-round cap). Covers AC-29..AC-32, AC-35 plus Phase 1–4
regression; 0 open findings, 0 gaps. Non-blocking advisories: manual subjective
visual/taste review of `/team` and `/home` remains manual; installed-PWA
handset walkthrough and human keyboard-only walkthrough remain manual; messaging
is not real-time (refresh on navigation/action); simultaneous duplicate channel
create race could surface a generic 500 rather than 409; service-worker
cacheable responses arriving before the user-set hook are held in memory and
flushed when it arrives (no mutation queue exists).

Execution chain for Phase 5 (Paperclip sub-issues): Acceptance Engineer →
Implementer (blocked by Acceptance) → Independent Verifier (blocked by
Implementer); RYA-47 → RYA-48 → RYA-49 all done (PASS). Local-only; no push,
merge or PR without explicit Board approval; assessment-only PR-readiness review
follows the verified PASS on the final HEAD.

**Phase 7 status:** VERIFIED PASS — round-2 Independent Verifier PASS at
`0d8b0020f3cdab2bebe52462ec8d1acc3ab2418a` on
`factory/phase-7-cloudflare-hosting` (`.pipeline/verify-0d8b002.md`; 0 gaps,
0 open findings, AC-36..AC-39 + regression AC-1..AC-35 met). Execution chain:
RYA-53 acceptance red tests/contract (`5141e0d`) → RYA-54 implementation
(`f751292`) with RYA-56 AC-36 fixture correction (`d61fdd8`) → RYA-55 round-1
Independent Verify FAIL at `d61fdd8` (`.pipeline/verify-d61fdd8.md`, 2 gaps) →
RYA-57 fix round 1 (`137a451`, `0d8b002`) → RYA-58 round-2 PASS. 1 verify ⇄
fix round used of the 3-round cap. Tasks P7-T1–P7-T5 are complete from this
verified evidence. Cloudflare hosting decisions (2026-12-25) are recorded
below. Release completed 2026-12-26: PR-readiness PASS at `eaecb86`, live at
`https://digipark.digipark.workers.dev`; the deploy-surfaced smoke propagation
race and production `/login` demo hint were fixed in `2d9fe72` (RYA-60),
independently verified PASS (RYA-61), merged to `main`, and auto-deployed
green (run `51800729538`). See the Phase 7 completion record below.

Phase 5 is detailed below (P5-T1–P5-T5) and completed (5 of 5 in the original
autonomous Zone 2 batch); after its independent verified `PASS`, the Factory
Lead launched assessment-only PR-readiness, the Board accepted merge, and PR #1
merged to `main` (`375bf30`). Phase 7 follows the merged PR #2 baseline
`ba9c801` and is complete; Phase 8 is the current phase from `main` `c952be1`.

## Manager mobile UI/UX decisions (Board answers, 2026-12-26)

Board answers from Paperclip interaction `2487b19f-1a5e-43f8-8d13-9504e17aed40`
on RYA-66 (recorded in `ANSWERS.md` Q-013):

1. **Viewport scope (`manager_mobile_only`):** Manager **mobile only**
   (≤767px); manager desktop pages keep the existing desktop design.
2. **Manager Home clock card (`same_simplified_as_employees`):** Manager
   mobile Home uses the same simplified Deputy clock card as employees
   (AC-40 semantics); desktop manager Home keeps the legacy card.
3. **Manager navigation (`four_tabs_drawer_and_home`):** Same 4-tab floating
   pill (Home, Team, Schedule, Timesheets) with Payroll, Staff, Settings,
   Leave, Availability, Calendar and Preferences in the account drawer, plus
   manager Home links/cards.
4. **Screens to convert (`all_manager_routes`):** All manager mobile routes —
   Home, Schedule, Timesheets, Team, Payroll, Staff, Settings, Leave,
   Availability, Calendar, Notifications, Profile, Shift details, Payslip,
   Upcoming/Available — converted to the Deputy mobile UI while preserving
   manager functionality.
5. **Theme/festive preferences (`yes_same_preferences`):** Managers get the
   same dark mode / device-timezone / Snow / Lights preferences as employees
   (same localStorage store), with dark canvas and festive overlays on manager
   mobile.

## Phase 9 tasks (completed — verified PASS at c1f00fe)

Phase 9 applies the Deputy mobile UI/UX to manager accounts on mobile for the
shell, Home and shared tabs (AC-42, AC-43, AC-44; cumulative AC-46). Work on
phase branch `factory/phase-9-manager-mobile-shell` from `main` `ec14cb9` +
the RYA-66 planning commit. Keep all AC-1..AC-41 behaviour/tests green;
desktop manager and employee flows stay unchanged. Acceptance Engineer adds
the Phase 9 acceptance contract (pinned selectors/testids and exact test
inventory) before implementation.

### P9-T1 Manager mobile Deputy shell, navigation and preferences (AC-42)

- Broaden the mobile Deputy design-system CSS scope in `src/app/globals.css`
  from `.hl-app--employee` to manager accounts too (e.g.
  `.hl-app--employee, .hl-app--manager` or a shared class) including the
  `body:has(...)` mobile canvas rule; keep all Deputy rules inside
  `@media (max-width: 767px)` so desktop manager is unchanged.
- `AppShell.tsx`: for manager mobile render the Deputy topbar
  (`data-testid="deputy-topbar"`), account drawer
  (`data-testid="deputy-account-drawer"`) and floating pill nav with the
  same four tabs and styles; manager route titles (Home, Team, Schedule,
  Timesheets, Payroll, Staff, Settings, Leave, Availability, Calendar,
  Notifications, Profile/Edit Profile, Preferences, Upcoming shifts,
  Available shifts, Shift details, Payslip) + back controls + route context
  actions; manager drawer options: Profile header, Preferences, Payroll,
  Staff, Settings, Leave, Availability, Calendar, Log out, business pill.
  Desktop header/menu and employee drawer unchanged.
- Preferences/theme/festive: `/preferences` styled in Deputy mobile design
  for managers; switches (`Override theme`, `Dark theme`, device timezone,
  `Snow`, `Lights`) operate and persist via `harbourline.deputy.preferences.v1`;
  `data-dep-theme="dark"` yields the `rgb(20, 12, 44)` manager mobile canvas;
  Snow/Lights show festive overlays on manager mobile Home.

### P9-T2 Manager mobile Home and simplified clock card (AC-43)

- `src/app/(app)/home/page.tsx`: manager mobile renders a Deputy Home
  (`data-testid="manager-dashboard"` retained) with `DeputyFestive` and the
  AC-40 simplified note-free clock card (`EmployeeClockCard` or equivalent)
  on mobile only; manager desktop Home keeps the legacy `ClockCard` and
  desktop layout/content unchanged.
- Preserve all manager dashboard data/actions (existing dashboard `data-testid`
  hooks and values: today on-shift/scheduled/open-shift counts, week scheduled
  hours/labour cost/published shifts, pending approvals leave/offers/swaps/
  timesheets/total, quick links Schedule/Timesheets/Payroll/Leave/Team) in
  Deputy cards/rows; keep the upcoming-shifts card + Shift shortcuts; add
  Deputy link cards for manager access to Payroll/Pay, Leave/Availability,
  Staff, Settings and Tasks/Timesheets; ≥40px mobile targets, no horizontal
  overflow at 390px.

### P9-T3 Manager mobile Schedule, Timesheets, Team and shift details (AC-44)

- `ScheduleClient.tsx`: manager mobile uses the Deputy schedule (date stepper,
  month calendar picker, area-banded day list for all employees, week grid
  toggled from the topbar) with all manager actions preserved: Add shift,
  edit/duplicate/delete, draft/publish, publish all drafts, open shifts with
  requests/assign/approve, conflict/availability warnings, location filter and
  search, plus an Edit/manage path from manager shift rows.
- `ManagerTimesheetsClient.tsx`: Deputy mobile cards/status pills/dialogs for
  manager review (approve, bulk approve, reject with reason, edit, add manual
  entry, reopen); topbar `+` opens add manual entry (wire
  `harbourline:timesheets-new` or equivalent); existing accessible names/
  test hooks preserved; dialogs fit 390px; ≥40px touch targets.
- `TeamClient.tsx`: manager mobile Deputy team hub with manager news
  authoring (topbar `+`/FAB new announcement, edit/delete) and messaging
  controls (chips, conversation list, thread overlay + back, send, new DM);
  employee team behavior unchanged.
- `shifts/[id]/page.tsx` (+ `ShiftDetailActions`/manager edit hook): Deputy
  shift details for managers with back control and manager-only Edit action
  instead of employee Request/Can't work actions; drafts stay manager-only.
- Desktop manager Schedule/Timesheets/Team/Shift details stay unchanged.

### P9-T4 Phase 9 acceptance, verification and release (AC-46)

- Acceptance Engineer: add the Phase 9 acceptance contract + new red E2E spec
  (e.g. `e2e/32-phase9-manager-mobile.spec.ts`) for AC-42..AC-44 at 390×844
  plus desktop regression; update the superseded manager-mobile assertions in
  `e2e/06-mobile-shell.spec.ts` (AC-7) and the mobile case of
  `e2e/31-phase8-home-clock-card.spec.ts` (AC-41) per AC-46 without weakening
  employee/desktop coverage; commit `test(acceptance): red tests for phase 9
  manager mobile shell` on the phase branch.
- Implementer: implement P9-T1..P9-T3 to green on the same phase branch, run
  `npm run db:reset`, `npm run gate`, `npm run test:e2e`, `git diff --check`,
  and commit locally (no push/deploy).
- Independent Verifier: grade the exact committed phase HEAD read-only against
  AC-42..AC-44 + regression, write `.pipeline/verify-<short-sha>.md`, post the
  verdict on its own issue and mark it `done`.
- Factory Lead: on PASS, update completion docs from verified evidence, merge
  and push the verified HEAD to `main`, watch the GitHub Actions deploy run,
  and verify live smoke checks on `https://digipark.digipark.workers.dev`;
  then create Phase 10 sub-issues.

## Phase 9 acceptance contract (adopted at /acceptance, 2026-12-26)

Phase 9 (RYA-67 -> RYA-68 -> RYA-69; parent RYA-66) encodes AC-42, AC-43 and
AC-44 with cumulative AC-46 preservation on phase branch
`factory/phase-9-manager-mobile-shell` from planning commit `20da034`.
`src/**` remains at `20da034` in the acceptance commit; no production feature
code is implemented by acceptance. All existing Phase 1–8 terms, schema, seed,
APIs, backend clock-notes/timesheet behavior, tests and E2E coverage remain
unchanged unless explicitly superseded below for **manager mobile only**.
Employee mobile/desktop and desktop manager (>=768px) behavior is unchanged.
No internal component/prop API is prescribed; behavior, accessible
roles/labels, stable hooks and the manager-mobile scope are what the tests pin.

### Manager mobile shell, navigation and preferences (AC-42)

**Shell and tokens at 390x844.**

- Manager account (`maya@kestrel.test`) renders `.hl-app--manager` with
  `data-dep-theme="light"|"dark"`. In light mode the app canvas is
  `rgb(244, 242, 248)` (#f4f2f8), ink `rgb(28, 24, 48)` (#1c1830), Roboto
  `15px/22px` body typography and white 16px cards. Dark mode canvas is
  `rgb(20, 12, 44)` (#140c2c).
- On manager mobile the legacy `.hl-app-header` and `.hl-desktop-nav` are not
  rendered (count 0). Desktop keeps them unchanged.

**Deputy top app bar.**

- `[data-testid="deputy-topbar"]` renders with an `h1` route title and:
  - `/home` -> `Home` with business subtitle `Kestrel Pavilion`;
  - `/team` -> `Team` with business subtitle `Kestrel Pavilion`;
  - `/schedule` -> `Schedule`; `/timesheets` -> `Timesheets`;
    `/preferences` -> `Preferences`; `/profile` -> `Edit Profile`;
    `/availability` -> `Availability`; `/shifts/[id]` -> `Shift details`;
    `/payroll` -> `Payroll`; `/staff` -> `Staff`; `/settings` -> `Settings`;
    `/leave` -> `Leave`; `/calendar` -> `Calendar`; `/notifications` ->
    `Notifications`; `/upcoming` -> `Upcoming shifts`; `/available` ->
    `Available shifts`; `/payroll/payslips/[id]` -> `Payslip`.
- Topbar always exposes the notifications link accessible name
  `Notifications`, with `[data-testid="notification-badge"]` showing a numeric
  unread count when unread notifications exist, and the account avatar button
  accessible name `Account menu` (rendered initials `ML` for Maya Lin).
- Stacked routes expose a `Back` link (touch target >=40px); on `/shifts/[id]`
  its href is `/schedule`.
- Route context actions (buttons, accessible names, touch target >=40px):
  `/schedule` `Jump to today`, `Toggle schedule view`, `Open account menu`;
  `/timesheets` `New timesheet`; `/team` `New news post or message`;
  `/profile` `Save profile`; `/availability` `Add availability`.
- Every route context action is wired, never inert. On manager mobile
  `/availability` at 390x844, activating topbar `Add availability` must
  either focus the labelled `Unavailable date` control
  (`#unavailable-date`, inside the `Unavailable dates` form) and bring it
  into the viewport, or open a visible add-availability dialog/sheet
  (`role="dialog"` with accessible name matching
  `/^(add|new) availability$/i`). A click that leaves the page unchanged or
  the action inert fails AC-42.

**Mobile navigation and account drawer.**

- `navigation` accessible name `Mobile navigation` renders the four links
  `Home` (`/home`), `Team` (`/team`), `Schedule` (`/schedule`),
  `Timesheets` (`/timesheets`), each >=40x40px; active link has
  `aria-current="page"` and Deputy accent colour `rgb(56, 28, 176)` or
  `rgb(96, 72, 192)`. The pill is `position: fixed`, centered horizontally,
  left/right inset 16px, height 60–68px, radius >=28px, white surface in light
  mode; main content bottom padding is >=64px.
- `[data-testid="deputy-account-drawer"]` opens from `Account menu` and shows
  the profile link `Profile` (`/profile`), the business pill `Kestrel Pavilion`,
  `Options`, and the links accessible names/hrefs: `Preferences`
  (`/preferences`), `Payroll` (`/payroll`), `Staff` (`/staff`), `Settings`
  (`/settings`), `Leave` (`/leave`), `Availability` (`/availability`),
  `Calendar` (`/calendar`), plus a `Log out` button/link. Activating each link
  navigates to that route and closes/removes the drawer.
- Employee drawer remains unchanged: `Profile`, `Preferences`, `Payroll`,
  `Refer and earn $100`, `Log out`; no `Staff`, `Settings`, `Leave`,
  `Availability` or `Calendar` links.

**Preferences, theme and festive.**

- `/preferences` at 390x844 renders `[data-testid="deputy-preferences"]` with
  headings `Theme`, `Time`, `Festive` and switches accessible names
  `Override theme`, `Dark theme`, the device-timezone switch (accessible name
  matching `/device.?s time zone/i`, default checked), `Snow` and `Lights`.
- Initially `Override theme`/`Dark theme` are off (Dark disabled), device
  timezone is on, Snow/Lights are off. Enabling `Override theme` enables
  `Dark theme`; enabling both sets `data-dep-theme="dark"` on
  `.hl-app--manager`, canvas `rgb(20, 12, 44)`, and persists flags in
  localStorage `harbourline.deputy.preferences.v1` across reload. The
  timezone switch toggles and persists. Enabling Snow/Lights persists and
  renders `[data-testid="deputy-festive-snow"]` and
  `[data-testid="deputy-festive-lights"]` on manager mobile Home. Tests reset
  the preference store in `finally`.

### Manager mobile Home and simplified clock card (AC-43)

**Home cards and dashboard parity.**

- `[data-testid="manager-dashboard"]` renders (no `employee-dashboard`), with
  existing hooks and values matching `GET /api/dashboard`: `On shift now`
  (`dashboard-onshift-count`), `Scheduled today` (`dashboard-scheduled-count`),
  `Open shifts` (`dashboard-open-shifts-count`), `Scheduled hours`
  (`dashboard-week-hours` with `data-minutes`), `Labour cost (estimate)`
  (`dashboard-labour-cost` with `data-cents`), `Published shifts`
  (`dashboard-published-shifts`), pending approvals `dashboard-pending-leave`,
  `-offers`, `-swaps`, `-timesheets`, `-total`.
- `[data-testid="dashboard-quick-links"]` nav exposes `Schedule`, `Timesheets`,
  `Payroll`, `Leave`, `Team` with existing hrefs. `[data-testid="upcoming-shifts"]`
  renders with navigation `Shift shortcuts` exposing `All upcoming Shifts`
  (`/upcoming`), `Available Shifts` (`/available`), `Timesheets`
  (`/timesheets`).
- Manager Home provides a navigation accessible name `Manager shortcuts` with
  visible >=40px links to `/payroll` (label `Pay` or `Payroll`), `/leave`
  (`Leave` or `Time off`), `/availability` (`Availability`), `/staff`
  (`Staff`), `/settings` (`Settings`) and `/timesheets` (`Timesheets`,
  `My tasks` or `Tasks`). All mobile pages have no horizontal overflow at 390px.

**Simplified note-free clock card (same semantics as AC-40).**

- Existing hooks preserved: `[data-testid="clock-card"]`, `clock-now`,
  `active-clock` with `data-on-break="true"|"false"`, `clock-elapsed`,
  `clock-break-state` (`Working`/`On break`), `clock-break-total`
  (`Break: N min`), `clock-error` with `role="alert"`; heading `Clock in / out`
  remains attached (mobile heading may stay visually hidden per existing
  Deputy CSS). Buttons/controls keep names `Clock in`, `Start unscheduled
  shift`, `Start break`, `End break`, `Clock out`; selects are labelled
  `Clock location` and `Clock area`; primary controls are >=40x40px.
- With no active session and >=1 published assigned shift today, exactly one
  `[data-testid="clock-scheduled-shift"]` renders the earliest-starting shift
  (tie-break lowest id) as `{areaName}, {start} – {end}` using an en dash
  U+2013 and existing 12-hour lowercase am/pm format (e.g. `Floor Lead, 11:00 am
  – 3:00 pm`); later shifts are not rendered. No mode radios, `Today's shift`
  label/select, `#clock-shift`, `Start unscheduled shift`, `Starting in`,
  `Start shift`, menu/popup controls or chevron/ellipsis glyphs; no `Clock
  notes` label/text, textarea or `Save notes`.
- Clicking `Clock in` posts `POST /api/clock-in` with `{ shiftId: <earliest id> }`
  and omits `notes`. Active session has earliest `shiftId` and `notes === ""`;
  active view keeps elapsed/break/`Clock out`, starts/ends breaks, removes
  `Clock in`, and remains note-free across reload. `Clock out` posts
  `POST /api/clock-out` without a `notes` property and creates a pending
  `source: "clock"` entry linked to the earliest shift with `notes === ""`.
- Offline: with browser offline, clicking `Clock in` shows visible
  `[data-testid="clock-error"]` `role="alert"` matching
  `/online|offline|network/i`, creates no active session and queues no replay
  after reconnect/reload.
- With no active session and no published assigned shift today: visible
  `No scheduled shifts` sits above an enabled `Start unscheduled shift`;
  before tapping it, `Clock location`, `Clock area` and `Clock in` are hidden;
  tapping reveals both selects and `Clock in`. Missing selections keep `Clock
  in` disabled or create no session with a visible alert. Successful clock-in
  posts `{ locationId, areaId }` omitting `shiftId` and `notes`; active session
  has `shiftId: null`, selected location/area ids and `notes === ""`; clock-out
  omits `notes` and creates a pending `source: "clock"` entry with
  `shiftId: null`, `scheduledStartAt: null`, `varianceMinutes: null` and
  `notes === ""`.

### Manager mobile Schedule, Timesheets, Team and shift details (AC-44)

**Schedule `/schedule` at 390x844.**

- `[data-testid="mobile-schedule"]` has Deputy class `hl-dep-schedule` and
  replaces the legacy manager schedule. It contains date stepper controls:
  button `.hl-dep-datebar-label` showing the formatted selected date (`Mon, 4
  Oct` style) that toggles `[data-testid="deputy-month-calendar"]`, plus
  `Previous day`/`Next day` buttons. Month calendar exposes day buttons with
  `data-date="YYYY-MM-DD"`; choosing a date updates the datebar and closes the
  calendar.
- Day view renders area-banded sections `section[aria-label="<Area>"]` with
  `.hl-dep-area-band` headings for all employees/open shifts on the selected
  date. Shift rows are links
  `[data-testid="mobile-shift"][data-shift-id][data-status]` (>=40px touch
  target) showing employee/open name, time range (`9:00 am - 5:00 pm` style)
  and area; availability-warning rows expose `data-warning="true"` and
  `[data-testid="shift-warning"]` matching `/warning|unavailable|availability/i`.
- Topbar `Toggle schedule view` switches to `[data-testid="deputy-week-grid"]`
  containing `[data-testid="mobile-week-strip"]` and
  `[data-testid="deputy-week-block"][data-shift-id]`; toggling back restores
  the day list. Location filter and employee search remain accessible labels
  `Location` and `Search employees` inside `[data-testid="schedule-toolbar"]`.
- Manager actions remain reachable with existing accessible names/hooks:
  `Add shift` and `Publish all drafts`; dialogs `Add shift`/`Edit shift` fit
  390px; conflict save keeps the dialog open with `role="alert"` matching
  `/overlap|conflict/i`. Manager shift rows link to `/shifts/[id]`, whose
  manager `Edit shift` action opens the existing `Edit shift` dialog with
  `Save shift` (also `Cancel`), `Duplicate`, `Publish`/`Unpublish` and
  `Delete`; duplicate of an open shift creates a draft; publish-all publishes
  draft shifts; delete persists (API 404); open-shifts hooks
  `open-shifts`/`open-shift`/`open-shift-requests`/`open-shift-request` with
  `Approve`/`Assign` and labelled `Assign employee` remain usable.

**Timesheets `/timesheets` at 390x844.**

- `[data-testid="manager-timesheets"]` and `[data-testid="timesheet-filters"]`
  render in Deputy cards/dialogs; filters expose accessible labels `Week of`,
  `Location`, `Employee`, `Status` and `Clear filters`. Entries
  `[data-testid="manager-timesheet-entry"][data-entry-id][data-status]` are
  white 16px-radius cards with existing `TimesheetEntryDetails` hooks
  (`entry-status` pill, `entry-employee`, `entry-payable` with
  `data-payable-minutes`, `entry-rejection-reason`, etc.). Actions preserve
  accessible names `Edit`, `Approve`, `Reject`, `Reopen`, checkbox
  `Select entry <id>` and `Approve selected` (disabled until selection);
  reject dialog `Reject timesheet entry` requires a reason and shows an alert
  when blank; edit dialog `Edit timesheet entry` updates payable/notes; reopen
  returns approved entries to pending.
- Topbar `New timesheet` opens the `Add manual entry` dialog; existing visible
  `Add manual entry` trigger remains usable. The dialog has existing labelled
  fields (`Employee`, `Location`, `Area`, `Date`, `Start time`, `End time`,
  `Unpaid break (minutes)`, `Notes`) and `Save entry`, creates a pending
  `source: "manual"` entry, fits 390px, closes on Escape and restores focus to
  its trigger. All dialogs fit 390px; primary controls >=40px; no overflow.

**Team `/team` at 390x844.**

- Topbar `New news post or message` opens dialog `New announcement` (also
  existing `[data-testid="news-new-button"]`). News cards preserve
  `news-feed`, `news-post`, `news-title`, `news-body`, `news-author`,
  `news-timestamp` (`datetime` attr) and manager `Edit`/`Delete` buttons
  opening `Edit announcement` (manager CRUD persists via `/api/news`).
- Messaging preserves `messaging`, `filter-chip` for `all`/`unread`/`direct`/
  `channels` with `aria-pressed`, `conversation-list`, `conversation-item`,
  `conversation-name`, `conversation-preview`, `conversation-unread`,
  `thread`, `thread-title`, `message`, `message-author`, `message-timestamp`,
  `message-body`, `message-input`, `message-send`; thread overlay exposes
  button `Back to messages`; `New direct message` opens dialog `New direct
  message` with `Teammate` select and `Start conversation` creating/opening a
  DM thread (e.g. Tessa Brooks). Dialogs fit 390px; touch targets >=40px; no
  overflow. Employee team behavior remains unchanged (existing AC-29/AC-30/
  AC-36/AC-39 specs).

**Shift details `/shifts/[id]` at 390x844.**

- Manager mobile topbar title `Shift details` with `Back` link href `/schedule`.
  `.dep-shift-page` renders stacked rows with employee/open identity, full
  date, time range with en dash (`9:00 am – 5:00 pm`), duration (`(7h 30m)`),
  location, area, unpaid break (`Meal Break (unpaid)` / `30 min` or `No unpaid
  break` / `0 min`) and notes. Managers see a manager-only `Edit shift` button
  and no employee-only `Request shift` or `Can't work` buttons. Activating
  `Edit shift` opens the existing `Edit shift` dialog (in place or via manager
  schedule) with fields prefilled; saving persists via API and the detail page
  reflects updated time/notes. Draft shifts remain manager-visible with the
  same rows/Edit action. Dialog fits 390px; touch targets >=40px; no overflow.

### Desktop manager regression (AC-46 at 1280x800)

- `.hl-app-header` renders 64px tall with desktop `Primary navigation`; no
  `deputy-topbar`, no `deputy-account-drawer`, mobile nav hidden.
- `/home` retains `manager-dashboard` and the legacy clock card unchanged:
  `Scheduled shift`/`Unscheduled shift` radios, `Today's shift` select,
  `Clock notes` field and `Clock in`; no horizontal overflow.
- `/schedule` retains `schedule-toolbar`, `week-grid` with 7 `day-column`
  cells and `Add shift`; `mobile-schedule` is hidden/not rendered.
- `/timesheets` retains `manager-timesheets` and `timesheet-filters`; `/team`
  retains `team-page`, `news-feed`, `messaging`, `news-new-button`; shift
  details retains `.dep-shift-page` and desktop page head with h1 `Shift
  details`; no Deputy topbar/drawer and no overflow.

### Test inventory

New spec `e2e/32-phase9-manager-mobile.spec.ts` (11 tests):

1. `AC-42: manager mobile Deputy shell, topbar, pill nav, drawer links and
   employee drawer regression` — `.hl-app--manager` tokens/Roboto/canvas, no
   legacy header, topbar/title/subtitle/unread badge/avatar, pill geometry and
   active accent, drawer options each navigate + close, employee drawer
   unchanged.
2. `AC-42: manager mobile Preferences theme, device timezone, dark canvas and
   festive overlays persist` — Deputy preferences sections/switches, dark
   canvas/localStorage/reload persistence, timezone toggle, Snow/Lights
   overlays on Home, store reset.
3. `AC-42: manager mobile route titles, back controls and topbar context
   actions` — titles across manager routes, stacked Back controls, Schedule
   today/view/menu, Timesheets `+`, Team `+`, Profile save, Availability add
   (click focuses in-viewport `Unavailable date` or opens a labelled
   add-availability dialog/sheet; not inert).
4. `AC-43: manager mobile Home Deputy dashboard cards and simplified
   scheduled clock card` — dashboard hooks parity with API, quick links,
   upcoming Shift shortcuts, Manager shortcuts link cards, earliest shift line,
   forbidden legacy/notes UI, offline alert/no session/no replay, auto
   `shiftId` clock-in without notes, active breaks/reload, note-free clock-out
   and linked pending entry, touch targets/overflow.
5. `AC-43: manager mobile Home no scheduled shifts reveals unscheduled form
   and clocks in note-free` — `No scheduled shifts` above CTA, hidden controls
   before reveal, required selects, unscheduled body without `shiftId`/`notes`,
   active session null shift, note-free reload/clock-out and pending null-shift
   entry, touch targets/overflow.
6. `AC-44: manager mobile Deputy Schedule day/week views, month picker,
   filters, warnings and open-shift review` — Deputy schedule/datebar/month
   calendar/area bands/day rows, availability warning row, week-grid toggle,
   location/search filters, conflict validation alert, open-shift request
   approve and direct assign, touch targets/overflow.
7. `AC-44: manager mobile Deputy Schedule add/edit/duplicate/draft
   publish/publish-all/delete actions` — Add shift dialog create draft, row ->
   detail -> Edit save, Publish/Unpublish, publish all drafts, duplicate open
   shift draft, delete with 404 confirmation, dialogs fit/touch/overflow.
8. `AC-44: manager mobile Timesheets Deputy review workspace, dialogs, actions
   and topbar add manual entry` — cards/pills/filters, edit recalculation,
   approve/reopen, reject required reason, topbar + manual dialog create,
   bulk approve, Escape/focus, touch targets/overflow.
9. `AC-44: manager mobile Team Deputy news authoring, messaging controls,
   thread overlay and new DM` — topbar + creates announcement, author/time,
   edit/delete persistence, filter chips, thread/back/send persistence, new DM,
   touch targets/overflow.
10. `AC-44: manager mobile shift details Deputy rows, back to Schedule and
    manager-only Edit action` — stacked rows, no employee actions, Edit dialog
    save/persist, Back to `/schedule`, draft manager-visible, fit/touch/overflow.
11. `AC-46: desktop manager shell, legacy clock card and Schedule/Timesheets/
    Team/shift details stay unchanged` — all desktop preservation checks at
    1280x800.

Updated existing specs (only superseded manager-mobile legacy assertions;
employee/desktop coverage and API tests preserved):

- `e2e/06-mobile-shell.spec.ts` — manager mobile shell test updated to Deputy
  topbar/tokens/canvas/pill geometry/active accent/touch targets; manager
  Account menu test updated to Deputy drawer options; employee drawer checks,
  route-load checks and desktop manager 1280px coverage retained; login page
  mobile checks unchanged.
- `e2e/31-phase8-home-clock-card.spec.ts` — manager mobile case updated to the
  AC-43 simplified note-free scheduled clock card (earliest shift, auto
  clock-in, break/clock-out without notes, linked pending entry); manager
  desktop legacy clock card test unchanged; all employee mobile/desktop tests
  unchanged.
- `e2e/18-phase3-rbac.spec.ts` — manager branch keeps legacy radio/select/
  notes assertions at 1280px only; at 390px manager now asserts the simplified
  note-free card (no radios/select/notes, scheduled line or `No scheduled
  shifts` + primary action); employee branch and API/auth tests unchanged.
- `e2e/09-schedule.spec.ts` — mobile manager schedule test updated from legacy
  week-strip/day-list to Deputy schedule (`deputy-topbar`, `mobile-schedule`
  `hl-dep-schedule`, datebar/month calendar date selection, `mobile-shift` row,
  dialog Escape/focus); desktop schedule/API tests unchanged.

Unchanged regression coverage (must stay green): all other `e2e/*.spec.ts`
including employee Assistant/Deputy flows `15-clock`, `16-employee-timesheets`,
`17-manager-timesheets`, `19-phase3-contract-fix`, `20`–`23` payroll,
`24-team-news`, `25-team-messaging`, `26-dashboard`, `27-offline`,
`28-accessibility`, `29-deputy-ui-ux`, `30-phase7-health`, plus
`tests/acceptance/*.test.mjs` and `npm run gate`.

### Manual validation (Phase 9 acceptance)

These subjective/visual checks remain manual for the Independent Verifier /
Factory Lead and are not encoded as brittle visual assertions:

1. Visual taste review of manager mobile shell, topbar, pill nav, drawer,
   Preferences, Home cards, Schedule/Timesheets/Team/shift details at 390px
   against the Board answers (`ANSWERS.md` Q-013) and Deputy mobile reference
   tokens/spacing/contrast.
2. Real-handset/emulator check of dark theme, Snow/Lights festive overlays,
   OS keyboard/screen-reader announcements for manager topbar/drawer/forms, and
   no horizontal scroll under dynamic browser chrome.
3. Visual confirmation that desktop manager pages at 1280px and employee
   mobile/desktop pages are visually unchanged versus the Phase 8 baseline.
4. End-to-end live/manual smoke after the Factory Lead release: manager sign-in
   at 390px traversing Home, Schedule, Timesheets, Team and shift details, then
   desktop smoke, on the deployed URL.

## Phase 10 acceptance contract (adopted at /acceptance, 2026-12-27)

Phase 10 (RYA-74 -> RYA-75 -> RYA-76; parent RYA-66) encodes AC-45 and
cumulative AC-46 on phase branch `factory/phase-10-manager-mobile-admin` from
Phase 9 verified/released HEAD `ae274d5`. `src/**` remains at `ae274d5` in the
acceptance commit; no production feature code is implemented by acceptance.
All Phase 1–9 schema, seed, APIs, backend behaviour, tests and E2E coverage
remain unchanged unless explicitly superseded below for **manager mobile
routes in AC-45**. Employee mobile/desktop and desktop manager (>=768px;
tested at 1280x800) behavior is unchanged. No internal component/prop API is
prescribed; behavior, accessible roles/names/labels, stable hooks and the
manager-mobile scope are pinned.

### Shared manager-mobile contract (AC-45 / AC-46)

**Shell and topbar at 390x844 (Phase 9 contract preserved on every AC-45
route).**

- Manager mobile keeps `.hl-app--manager`, `data-dep-theme`, the Deputy topbar
  `[data-testid="deputy-topbar"]` with `h1` route title, `Notifications` link
  (`aria-label="Notifications"`), `Account menu` avatar button and the floating
  `Mobile navigation` (Home/Team/Schedule/Timesheets). Legacy
  `.hl-app-header` and `.hl-desktop-nav` remain absent on manager mobile.
- Topbar titles: `/payroll` -> `Payroll`; `/payroll/payslips/[id]` ->
  `Payslip`; `/staff` -> `Staff`; `/settings` -> `Settings`; `/leave` ->
  `Leave`; `/availability` -> `Availability`; `/calendar` -> `Calendar`;
  `/notifications` -> `Notifications`; `/profile` -> `Edit Profile`;
  `/upcoming` -> `Upcoming shifts`; `/available` -> `Available shifts`.
- Every stacked AC-45 route exposes a `Back` link >=40x40px. On
  `/payroll/payslips/[id]` the topbar `Back` link href is `/payroll`; the
  payslip view also exposes `Back to payroll` with href `/payroll`.
- `Account menu` avatar button is >=40x40px. Manager topbar `Add availability`
  on `/availability` is >=40x40px and must not be inert (see Availability).

**Deputy mobile styling and accessibility (pinned).**

- Deputy card surface pinned by tests: computed `background-color`
  `rgb(255, 255, 255)` (`var(--dep-card)`), top border colour
  `rgb(237, 237, 237)` (`1px solid var(--dep-line)`), border radius >=16px.
  This applies to the pinned card elements listed per route below.
- Deputy status pill pinned by tests: element carries `.dep-status-pill` and is
  the only `.dep-status-pill` in its pinned row/card. Payroll/staff/leave status
  pills must expose status text equal to the status label case-insensitively
  (`Draft`, `Finalised`, `Active`, `Inactive`, `Pending`, `Approved`,
  `Declined`) with no extra glyph/suffix in the text content (CSS
  backgrounds/borders/`::before` decoration are allowed); `/availability`
  date row pill text contains `Unavailable`; `/available` shift pill contains
  `Available`.
- Primary/used controls exercised by tests are >=40x40px (buttons, links used
  as actions/rows, form inputs/selects, tabs, day chips, topbar Back/actions,
  dialog buttons). Cards, forms, dialogs and route content fit 390px with no
  horizontal overflow (`documentElement` and `body` `scrollWidth <=
  innerWidth + 1`). Dialog `role="dialog"` elements fit within the 390px
  viewport (`x >= -1`, `x + width <= 391`, `y >= -1`) and hidden after
  save/cancel/Escape where tested.
- Successful saves surface a visible `role="status"` message matching the
  pinned text patterns (`payroll settings saved`, `business settings saved`,
  `location saved`, `area saved`, `saved|added|created` for staff create,
  `saved|updated|created` for staff edit, `deactivat|updated|saved` for staff
  deactivate, `reactivat|updated|saved` for staff reactivate,
  `availability saved`, `profile saved`, `password changed`). Validation/API
  errors surface visible `role="alert"` messages with existing error copy
  (`payroll-settings-error`, notifications load error `Could not load
  notifications.`, business settings validation error, incorrect current
  password). Existing labelled controls and keyboard-accessible dialogs are
  preserved; no legacy `.hl-app-header` on mobile.

### Route contracts (AC-45)

#### `/payroll` — manager payroll workspace

- Root `[data-testid="payroll-manager"]` carries class `hl-dep-payroll`
  (mobile only; desktop root stays legacy). Topbar title `Payroll`, Back link
  visible, no overflow.
- Deputy cards: `payroll-settings`, `payg-rules`, `public-holidays`,
  `pay-run-builder`; holiday rows `holiday-row[data-holiday-id][data-holiday-
  date]`; pay-run rows `pay-run-row[data-pay-run-id][data-status]`; detail
  `pay-run-detail[data-pay-run-id][data-status]`; employee card
  `pay-run-employee[data-employee-id]`; adjustment rows `adjustment-row`;
  employee totals `employee-total[data-total="gross"|"super"][data-cents]`.
  Each row/card/total listed is a pinned Deputy card.
- Status pills `data-testid="pay-run-status-pill"` with `.dep-status-pill` on
  the run row and on the detail header (detail locator uses `.first()`);
  visible text `Draft`/`Finalised`.
- Existing controls/labels preserved and wired at 390px: settings inputs
  `Superannuation rate (%)` etc, button `Save payroll settings` (>=40px),
  invalid value (150%) shows `payroll-settings-error` role=alert without API
  mutation, valid save PATCH `/api/payroll/settings` 200, status
  `Payroll settings saved.`, API persisted (super 11.5% -> 1150 bps).
- Public holidays: `Add public holiday` (>=40px) opens dialog `Add public
  holiday` (fits), fields `Date`/`Name`, `Save holiday` POST
  `/api/payroll/holidays` 201, dialog hidden, new row visible/Deputy card with
  `Edit` and `Remove` (>=40px); `Edit` opens dialog `Edit public holiday`
  (fits), `Save holiday` PATCH 200, row text updates; `Remove` DELETE 200 and
  row removed.
- Pay-run builder: `Period start`/`Period end`, `Create draft` (>=40px) POST
  `/api/payroll/pay-runs` 201; detail visible with `data-status="draft"` and
  draft pill; run row visible/card/draft pill.
- Draft detail: `Add adjustment` (>=40px) opens dialog `Add adjustment`
  (fits), fields `Employee`/`Type`/`Label`/`Amount (AUD)`, `Save adjustment`
  POST `/api/payroll/pay-runs/{id}/adjustments` 201, dialog hidden, adjustment
  row visible/card, employee card/total cards present; `Recalculate` (>=40px)
  POST `/api/payroll/pay-runs/{id}/recalculate` 200 updates gross
  `26500`/super `2760`; `Finalise pay run` (>=40px) POST
  `/api/payroll/pay-runs/{id}/finalise` 200 updates detail/row
  `data-status="finalised"` + `Finalised` pills and `pay-run-run-number`
  `Run #n`; `export-csv` link visible/>=40px with href
  `/api/payroll/pay-runs/{id}/export.csv` downloads
  `pay-run-<id>.csv`; `view-payslip-link` >=40px navigates to
  `/payroll/payslips/<id>`.
- Existing payroll API/data/RBAC behavior (draft/finalise balances, CSV
  fields, gross/super/PAYG/net values, employee no manager controls) remains
  covered by `20`–`23` and API suites; mobile must not regress them.

#### `/payroll/payslips/[id]` — manager payslip detail

- Topbar title `Payslip`, Back href `/payroll` (and internal `Back to payroll`
  link href `/payroll` >=40px). Root
  `[data-testid="payslip-detail"][data-payslip-id]` carries class
  `hl-dep-payslip` and is a Deputy card; each `payslip-amount[data-field]`
  (`ordinaryPay`, `overtimePay`, `allowances`, `deductions`, `gross`, `super`,
  `payg`, `net`) is a Deputy card and keeps its exact displayed/documented
  cents and money text; each `payslip-hours[data-hours-kind]` is a
  `.dep-status-pill`; `.hl-payslip-meta .hl-payroll-total` is a Deputy card.
- Preserved hooks/text: `payslip-period`, `payslip-run-number` `Run #n`,
  `payslip-employee`, `payslip-rate` `$30.00/hour`, headings/regions `Pay
  lines`, `Allowances and deductions`, `Daily breakdown`,
  `payslip-line[data-line-type]`, `payslip-adjustment[data-type]`,
  `payslip-payg-disclaimer` with `estimate only`/`not ATO`.
- Print layout unchanged: at desktop 1280x800 legacy `.hl-app-header`,
  `.hl-page-head h1` Payslip, no Deputy topbar; under `print` media
  `.hl-app-header`, `.hl-page-head`, `.hl-no-print` are hidden while
  `payslip-detail` and net `$284.20` remain visible.

#### `/staff` — manager staff directory

- Root `[data-testid="deputy-staff"]` visible; no visible legacy `<table>` at
  390px (`table` elements hidden/not rendered). Cards
  `staff-card[data-staff-id][data-active]` are Deputy cards showing name,
  email, role (`Employee`/`Manager`), area/location, rate `A$32.50` etc and one
  `.dep-status-pill` (`Active`/`Inactive` exact). Card controls `Edit`,
  `Deactivate`/`Reactivate` >=40px.
- Existing filters/labels use their accessible names: `Search staff` (>=40px),
  `Filter by location`, `Filter by area`, `Filter by status`; search `Owen`
  hides Tessa, location `North Quay` shows Sora/hides Owen, area `Kitchen`
  shows Vincent, `inactive` status filter shows only inactive cards.
- Add staff: `Add staff` button >=40px opens the existing form (heading or
  `role="dialog"` named `Add staff`; dialog must fit 390px). Preserved labelled
  fields: `First name`, `Last name`, `Preferred name`, `Email`, `Phone`,
  `Employment type` (`part-time`), `Start date`, `Primary location`
  (`North Quay`), `Area` (`Guest Desk`), `Hourly rate (AUD)` (`31.25` ->
  API `hourlyRateCents=3125`), `Annual leave balance (days)`,
  `Sick leave balance (days)`, `Role` (`employee`), `Save` >=40px; success
  status; card `data-active="true"` shows `A$31.25`, `North Quay`,
  `Guest Desk`.
- Edit staff: card `Edit` opens heading/dialog `Edit staff` (dialog fits);
  edit preferred name/phone/hourly rate (`33.50` -> API 3350), `Save` status,
  card shows `A$33.50`; API persists preferredName/phone.
- Deactivate: card `Deactivate` opens native confirm or styled `role="dialog"`
  confirm; card becomes `data-active="false"`, pill `Inactive`, status visible,
  API `active=false`, `Reactivate` shown; inactive filter works; `Reactivate`
  status visible, card `data-active="true"`, pill `Active`, API `active=true`.
- Existing staff API validation/rate conversion/AUD and directory data stay
  covered by `03-staff` API tests; leaf UX may render card list instead of
  desktop table.

#### `/settings` — manager business settings, locations and areas

- Root `[data-testid="deputy-settings"]` visible; tablist role with name
  `Settings sections`; tabs `Profile`, `Business`, `Locations`, `Areas` each
  `role="tab"` >=40x40px, exactly one `aria-selected="true"`, selected tab text
  colour in Deputy accents `rgb(56, 28, 176)`/`rgb(96, 72, 192)` and background
  in soft accents `rgb(236, 228, 255)`/`rgb(236, 232, 248)`.
- Business tab: labelled fields `Business name` (initial `Kestrel Pavilion`),
  `Timezone`, `Currency`, `Week start`; empty/validation failure surfaces
  role=alert matching `business|required|empty|invalid` without losing data;
  valid `Save business settings` PATCH `/api/settings` 200, status
  `Business settings saved.`, API persisted, reload + tab selection shows
  saved `Business name`.
- Locations tab: `Add location` >=40px; `role="form"` name `Location form`
  with labels `Name`, `Address`, `State`, `Save location`; save POST
  `/api/locations` 201, form closes, status `Location saved.`, row
  `[data-location-row]` is a Deputy card with `Edit`/`Delete` >=40px; edit
  prefills and saves PATCH 200 updating address/status; delete accepts native
  or custom confirm, DELETE 200, row gone.
- Areas tab: rows `[data-area-row]` Deputy cards with `Edit`/`Delete` >=40px;
  edit opens `role="form"` `Area form` with label `Colour` (`#1f77bd`), save
  PATCH `/api/areas/{id}` 200, status `Area saved.`, row shows `#1f77bd`,
  reload + Areas tab persists.
- Desktop `/settings` keeps vertical legacy tablist `aria-orientation="vertical"`
  and `.hl-settings-layout` (AC-46 regression).

#### `/leave` — manager leave review; employee self-service unchanged

- Manager mobile renders `[data-testid="deputy-leave-review"]`; employee
  `[data-testid="deputy-leave"]` must be absent, and no `New leave request`
  button. `leave-history` remains visible with `leave-request[data-leave-id]`
  rows carrying `data-status`; each row is a Deputy card showing employee
  name, leave type (`Annual`/etc), dates, reason, exactly one
  `.dep-status-pill` whose text equals `Pending`/`Approved`/`Declined`, and
  for pending requests a labelled `Manager note` input plus `Approve` and
  `Decline` buttons >=40px.
- Approve pending: POST `/api/leave/{id}/approve` 200, row becomes
  `data-status="approved"`, pill `Approved`, manager note visible, `Approve`
  control removed. Decline pending: enter note, POST `/api/leave/{id}/decline`
  200, row becomes `data-status="declined"`, pill `Declined`, note visible. API
  `GET /api/leave` reflects statuses/notes; reload persists notes.
- Employee mobile self-service remains `DeputyLeave` (`deputy-leave`, no
  review root, `New leave request` opens the `Leave request` dialog with `Leave
  type`, `Start date`, `End date`, `Reason`) with no overflow. Desktop manager
  and employee leave layouts/data/tests unchanged.

#### `/availability` — manager own availability; employee DeputyAvailability unchanged

- Manager mobile renders `[data-testid="deputy-manager-availability"]`;
  `[data-testid="deputy-availability"]` absent. Headings `Weekly availability`
  and `Unavailable dates`; `weekly-availability` contains seven
  `availability-day-row[data-weekday="monday"..."sunday"]` Deputy cards; each
  row has a labelled `Available on <Weekday>` checkbox and `<Weekday> start`/
  `<Weekday> end` time inputs >=40x40px.
- Topbar `Add availability` (>=40px) focuses the labelled `Unavailable date`
  control `#unavailable-date` inside `Unavailable dates`, in viewport
  (`document.activeElement === control`, rect inside viewport), or opens a
  visible dialog `/^(add|new) availability$/i` (fits 390px); dialog closes with
  Escape. `Save availability` >=40px PUT `/api/availability/weekly` 200,
  status `Availability saved.`, API weekly persisted (Tuesday unavailable,
  Wednesday 10:00-14:00), reload shows persisted values.
- Date blocks: `Unavailable date` input and `Add unavailable date` button
  >=40px; POST `/api/availability/date-blocks` 201; row
  `[data-testid="unavailable-date"][data-date="2029-01-15"]` is a Deputy card
  with `.dep-status-pill` containing `Unavailable` and a `Remove` button
  >=40px; DELETE `/api/availability/date-blocks/{id}` 200 removes row.
- Employee mobile `/availability` remains `DeputyAvailability`
  (`deputy-availability`, headings `One off`/`Recurring`, no manager root);
  topbar `Add availability` opens its existing `Add availability` dialog.
  Desktop manager/employee `AvailabilityClient` remains unchanged (`10`/`14`/
  API suites cover it).

#### `/calendar` — manager personal week calendar

- Root `[data-testid="deputy-calendar"]` visible; `calendar-mobile` renders
  `calendar-week-strip` with seven `calendar-day-chip[data-date]` buttons
  >=40x40px, selected chip `aria-pressed="true"`, text colour in Deputy
  accents and background in soft accents; `calendar-day-list` renders
  `calendar-shift[data-shift-id]` Deputy cards containing time range
  (`9:00 am – 5:00 pm`), area and location; selecting another day chip updates
  list.
- Header controls `Previous week`, `Next week`, `Today` >=40x40px; `calendar-
  totals` visible; week navigation updates URL `weekStart=` and reloads
  shifts accordingly; no overflow. Desktop `/calendar` keeps `calendar-week`,
  seven `calendar-day` cells, no `calendar-mobile`, unchanged (`10`/33 desktop
  test).

#### `/notifications` — manager notifications list

- Topbar has `Notifications` link and numeric unread badge
  `[data-testid="notification-badge"]` when unread exists. Opening
  `/notifications` renders `[data-testid="deputy-notifications"]` root;
  `notifications-list` items `notification-item[data-notification-id]` are
  Deputy cards in API newest-first order with title/body and `<time
  datetime>`. Loading marks all read via existing `/api/notifications/read-
  all`, clears the topbar badge, API unread-count becomes 0 and stays cleared
  across reload. A failed notifications GET surfaces visible role=alert
  containing `Could not load notifications.` with no overflow.
- Employee mobile notifications (`13-notifications.spec.ts`) remain unchanged
  and keep `notifications-list`/`notification-item` hooks and read semantics.

#### `/profile` — manager edit profile

- Root `[data-testid="deputy-profile"]` visible with headings `Your details`,
  `Edit profile`, `Change password`; edit section is a Deputy card. Labelled
  `Preferred name` and `Phone` inputs >=40x40px prefilled with current profile.
- Topbar `Save profile` >=40px opens the styled `Edit Profile` confirmation
  `role="dialog"` (fits 390px, contains `your changes will apply to all
  businesses`, buttons `CANCEL`/`SAVE CHANGES` >=40px). `CANCEL` closes without
  API mutation; `SAVE CHANGES` PATCH `/api/profile` 200, closes, shows status
  `Profile saved.`, persists preferred name/phone across reload.
- Password: `Current password`/`New password` + `Change password`; wrong
  current password shows role=alert matching `incorrect` and does not change
  password (new password login 401); valid POST `/api/profile/password` 200
  shows status containing `Password changed`, new password logs in. (Tests
  restore password/profile in `finally`.)
- Desktop `/profile` unchanged (existing fields/Save profile/legacy header).

#### `/upcoming` and `/available` — manager subpages

- `/upcoming`: topbar title `Upcoming shifts`, Back visible, root
  `[data-testid="deputy-upcoming"]`; `.dep-week-card` visible; own upcoming
  shift rendered as `a[data-testid="upcoming-shift-row"][data-shift-id]` with
  href `/shifts/{id}`, >=40x40px, containing `9:00 am – 5:00 pm`, area and
  location.
- `/available`: topbar title `Available shifts`, Back visible, root
  `[data-testid="deputy-available"]`; open shift rendered as
  `a[data-testid="available-shift"][data-shift-id]` with href `/shifts/{id}`,
  >=40x40px, containing `12:00 pm – 4:00 pm`, area, location and
  `.dep-status-pill` containing `Available`. No overflow. Employee subpages
  and desktop manager subpages remain unchanged.

### Regression and RBAC contract (AC-46)

- **Desktop manager 1280x800 unchanged:** routes `/payroll`,
  `/payroll/payslips/[id]`, `/staff`, `/settings`, `/leave`, `/availability`,
  `/calendar`, `/notifications`, `/profile`, `/upcoming`, `/available` render
  legacy `.hl-app-header`, `.hl-desktop-nav`, `.hl-page-head` heading, no
  `deputy-topbar`/`deputy-account-drawer`, hidden `.hl-mobile-nav`, no
  overflow. Desktop payroll keeps all legacy controls, tables, vertical
  settings tablist, calendar week grid (`7` day cells, mobile hidden), etc.;
  desktop payslip print layout unchanged.
- **Employee mobile/desktop unchanged and RBAC preserved:** employee cannot
  view `/staff` or `/settings` (redirect away or 401/403; no manager data
  leaked); `/payroll` renders only `payroll-employee` with no manager hooks;
  employee mobile `/leave` renders `deputy-leave` (no review root) with
  `New leave request` present, and `/availability` renders
  `deputy-availability` (no manager root); desktop
  employee keeps legacy header/no Deputy topbar; all other permitted routes
  load with `main`, visible `h1` and no overflow at 390 and 1280.
- Existing API/server/schema/seed/RBAC behavior unchanged; no server/API
  implementation is requested by this acceptance phase.

### Change inventory for superseded manager-mobile assertions (AC-46)

Only manager-mobile assertions superseded by AC-45 were changed; desktop,
employee, API/validation and RBAC assertions were retained. No `.skip`/`.only`.

- `e2e/06-mobile-shell.spec.ts` — test renamed `AC-7 / AC-45`; added manager
  mobile Deputy root hooks for `/calendar` (`deputy-calendar`), `/payroll`
  (`payroll-manager.hl-dep-payroll`), `/profile` (`deputy-profile`), `/staff`
  (`deputy-staff`), `/settings` (`deputy-settings`); all route-load,
  no-overflow, mobile nav, employee and blocked-route checks kept.
- `e2e/11-open-shifts-leave.spec.ts` — after the existing manager leave flow,
  the mobile 390px assertion now requires `deputy-leave-review` visible and
  `deputy-leave` absent; all employee request/cancel, manager approve/decline
  with notes, balances, history, markers and API assertions kept.
- `e2e/14-phase2-rbac.spec.ts` — added manager mobile assertions:
  `/leave` -> `deputy-leave-review`; `/availability` ->
  `deputy-manager-availability`; `/notifications` -> `deputy-notifications`;
  desktop account-menu/heading/overflow checks and employee checks kept.
- `e2e/20-payroll-settings.spec.ts` — mobile manager `/payroll` now expects
  Deputy topbar `h1` (`Payroll`) and `payroll-manager.hl-dep-payroll` instead
  of legacy page `h1.first()`; all settings/holiday validation, touch target,
  Escape/focus and desktop/API tests kept.
- `e2e/22-payroll-ui.spec.ts` — mobile manager `/payroll` expects Deputy
  topbar `h1` + `hl-dep-payroll`; mobile payslip detail expects
  `payslip-detail.hl-dep-payslip`; all draft/adjust/recalculate/finalise/CSV/
  payslip values/touch targets and desktop/employee tests kept.
- `e2e/23-payroll-rbac.spec.ts` — for manager at 390px only, expects
  `payroll-manager.hl-dep-payroll`; 1280px manager and employee RBAC/overflow
  assertions kept.

### Test inventory mapped to AC-45 / AC-46

**New `e2e/33-phase10-manager-mobile-admin.spec.ts` (12 tests, 390x844 + 1280x800):**

1. `AC-45: manager mobile Payroll Deputy workspace — settings, holidays, draft, adjustment, recalculate, finalise, CSV and payslip` — root/class, cards, settings validation/save/status/persist, holiday CRUD dialogs fit, draft, adjustment dialog/row/totals, recalculate values, finalise status/pills/run number, CSV download, payslip navigation, no overflow.
2. `AC-45: manager mobile Payslip detail Deputy layout for any employee and unchanged print layout` — topbar title/Back href, `hl-dep-payslip` root/cards/pills/values/hooks/disclaimer, desktop/print unchanged.
3. `AC-45: manager mobile Staff Deputy cards, search/filter, add/edit rate conversion and deactivate/reactivate` — no visible table, card/pill/cards content, search/location/area filters, add dialog/form + AUD cents conversion, edit rate/name/phone, deactivate/reactivate persist, status pills, no overflow.
4. `AC-45: manager mobile Settings Deputy tabs, business settings, locations and areas persist at 390px` — selected tab accent/soft, business validation/save/reload, location create/edit/delete confirm, area colour edit/reload, no overflow.
5. `AC-45: manager mobile Leave review Deputy cards, approve/decline with notes and employee sheet stays employee-only` — review root/no employee component/no FAB, card/pill statuses, approve/decline notes persist, reload, employee DeputyLeave dialog unchanged.
6. `AC-45: manager mobile Availability Deputy weekly/date blocks, topbar Add availability and employee DeputyAvailability unchanged` — manager root, weekday rows/cards/inputs, topbar Add focus/dialog, save/persist, date block add/remove/pill, employee DeputyAvailability unchanged.
7. `AC-45: manager mobile Calendar Deputy week strip/day list, cards and week navigation at 390px` — root, 7 chips/aria-pressed/accents/touch, day list/Deputy shift cards, week navigation URL, totals, no overflow.
8. `AC-45: manager mobile Notifications Deputy list, unread badge clears on open and error state visible` — badge/opening/list order/cards/time, read clears badge/API unread, reload, error alert, no overflow.
9. `AC-45: manager mobile Profile Deputy edit, topbar save confirmation dialog and password validation` — root/headings/card, topbar save confirm fits/touch/cancel no mutation/save persist/reload, password validation/change/restore, no overflow.
10. `AC-45: manager mobile Upcoming and Available subpages are Deputy-styled with topbar title and back navigation` — wrappers/rows/cards/hrefs/times/area/location/pill/touch/no overflow.
11. `AC-46: desktop manager pages for AC-45 routes remain legacy 1280x800 without Deputy mobile chrome` — preservation guard for desktop legacy shell/controls/calendar/payslip print (expected to pass at baseline `ae274d5`).
12. `AC-46 / AC-3: employee mobile/desktop shells and permitted pages stay unchanged while manager-only routes stay blocked` — employee mobile/desktop shell/route/no-overflow + manager route RBAC (expected to pass at baseline `ae274d5`).

**Updated coverage (6 files):** `06-mobile-shell`, `11-open-shifts-leave`,
`14-phase2-rbac`, `20-payroll-settings`, `22-payroll-ui`,
`23-payroll-rbac` as documented above.

**Unchanged regression (must stay green):** all other `e2e/*.spec.ts`
(including `01`–`05`, `07`–`10`, `12`, `13`, `15`–`19`, `21`, `24`–`32`),
`tests/acceptance/*.test.mjs`, and `npm run gate`.

### Manual validation (Phase 10 acceptance)

These subjective/visual checks remain manual for the Independent Verifier /
Factory Lead and are not encoded as brittle visual assertions:

1. Visual taste review at 390x844 of every AC-45 route (Payroll, Payslip,
   Staff, Settings, Leave review, Availability, Calendar, Notifications,
   Profile, Upcoming, Available) against the Board answers (`ANSWERS.md`
   Q-013) and Deputy mobile reference tokens/spacing/contrast, including
   card/pill/button density and dialog fit with long content.
2. Real-handset/emulator check of dark theme, Snow/Lights festive overlays,
   OS keyboard/screen-reader announcements for the new manager mobile forms/
   dialogs/cards, and no horizontal scroll under dynamic browser chrome.
3. Visual confirmation that desktop manager AC-45 routes at 1280x800 remain
   unchanged versus the Phase 9 baseline, and payslip print preview matches
   the existing print layout.
4. End-to-end live/manual smoke after Factory Lead release: manager sign-in at
   390px traversing all AC-45 routes (including a payroll draft/adjust/
   finalise/export/payslip and staff/settings/leave edits) then desktop smoke
   on the deployed URL.

## Phase 10 tasks (completed — verified PASS at e4bf96b)

Phase 10 converts the remaining manager mobile routes (AC-45) and closes
regression/release (AC-46). Branch `factory/phase-10-manager-mobile-admin`
from the Phase 9 verified/merged HEAD. Phase 9 is independently verified PASS;
start Phase 10 execution after the Phase 9 merge/push/deploy completes.

### P10-T1 Manager mobile Payroll and payslip detail (AC-45)

- `PayrollManagerClient.tsx`: Deputy mobile cards/sections/pills/buttons/
  dialogs for pay rules and settings, public holidays, pay-run list and
  draft/detail view, adjustments, recalculate, finalise, CSV export and view
  payslip; dialogs fit 390px; ≥40px primary touch targets; keep existing
  accessible names/test hooks used by payroll tests.
- `PayslipDetailView` / `/payroll/payslips/[id]`: Deputy-styled manager
  payslip detail (print layout unchanged).

### P10-T2 Manager mobile Staff, Settings and Leave review (AC-45)

- `StaffClient.tsx`: Deputy mobile staff directory/search/filter, add/edit
  staff forms/dialogs and deactivate/reactivate, usable at 390px.
- `SettingsClient.tsx`: Deputy mobile business settings, locations and areas
  management at 390px.
- `LeaveClient.tsx` (manager): Deputy mobile leave review list (status pills,
  approve/reject-with-note); employee `DeputyLeave` sheet remains
  employee-only.

### P10-T3 Manager mobile Availability, Calendar, Notifications, Profile and subpages (AC-45)

- Manager mobile `/availability` Deputy styling (manager's own weekly
  availability + date blocks; employee `DeputyAvailability` unchanged).
- `/calendar`, `/notifications`, `/profile` (topbar save + styled confirm
  dialog), `/upcoming`, `/available` Deputy-styled for managers; all clear
  error/status messaging, no overflow, ≥40px primary touch targets, back
  navigation/titles.

### P10-T4 Phase 10 acceptance, verification, PR readiness and release (AC-46)

- Acceptance Engineer: add the Phase 10 acceptance contract + new red E2E
  spec (e.g. `e2e/33-phase10-manager-mobile-admin.spec.ts`) covering AC-45 and
  cumulative AC-46 regression; update any superseded manager-mobile legacy
  assertions in existing specs without weakening coverage; commit
  `test(acceptance): red tests for phase 10 manager mobile admin` on the
  Phase 10 branch.
- Implementer: implement P10-T1..P10-T3 to green, run `npm run db:reset`,
  `npm run gate`, `npm run test:e2e`, `git diff --check`, commit locally.
- Independent Verifier: grade the exact Phase 10 HEAD read-only against
  AC-45/AC-46/regression, write `.pipeline/verify-<short-sha>.md`; on PASS run
  assessment-only PR-readiness and record the verdict.
- Factory Lead: on PASS, update completion docs/roadmap from verified
  evidence, merge/push to `main`, watch the GitHub Actions deploy run and live
  smoke check; report manual handset visual review as the remaining human
  follow-up.

## Employee Home clock card decisions (Board answers, 2026-12-26)

Board answers from Paperclip interaction `0acebcf9-3a81-402f-a59a-049ceebae820`
on RYA-62 (recorded in `ANSWERS.md` Q-012):

1. **Scheduled-today display:** Role + time interval only
   (`{areaName}, {start} – {end}`, e.g. `7D, 11:00 am – 7:00 pm`), keep the
   existing `Clock in` button; no "Starting in…" line, chevron/ellipsis menu
   or `Start shift` rename.
2. **Multiple shifts today:** Auto-use the earliest-starting published shift.
3. **Unscheduled flow:** Only when no shift is scheduled today; show
   `No scheduled shifts` above `Start unscheduled shift`, and the button
   reveals the Clock location/area form on tap.
4. **Clock notes:** Remove all clock-notes UI (pre-clock-in field and
   active-session field + `Save notes`); backend notes storage/API and
   timesheet notes stay.
5. **Scope:** Employee Home on mobile + desktop; manager Home unchanged.

## Phase 8 tasks (completed — verified PASS at 8a99565)

Phase 8 refines the employee Home clock card (AC-40, AC-41) on top of the
merged Phase 7 `main` baseline `c952be1`. Work on phase branch
`factory/phase-8-home-clock-card`. Keep all AC-1..AC-39 behaviour/tests green;
update existing E2E assertions that depended on the superseded employee clock
UI without weakening API-level clock/notes coverage. Never change manager
Home clock card behavior or remove backend clock-notes APIs. Acceptance
Engineer adds the Phase 8 acceptance contract (pinned selectors/testids and
exact test inventory) before implementation.

### P8-T1 Employee Home scheduled and unscheduled clock modes

- In employee Home only (mobile + desktop), remove the Scheduled shift /
  Unscheduled shift mode radios/toggle and the `Today's shift` select.
- When no active session and `scheduledShifts` has ≥1 entry, render the
  earliest-starting shift (earliest `startTime`, tie-break lowest `id`) as a
  single line `{areaName}, {formatTime12h(startTime)} – {formatTime12h(endTime)}`
  (e.g. `7D, 11:00 am – 7:00 pm`) plus the existing `Clock in` button; hide
  `Start unscheduled shift`; no countdown/chevron/menu/`Start shift`.
- Clicking `Clock in` auto-clocks into that earliest shift (no shift picker,
  no notes payload).
- When no active session and no published assigned shift today, render
  `No scheduled shifts` above an enabled `Start unscheduled shift` button with
  no Clock location/Clock area selects and no `Clock in` button visible until
  the button is tapped; tapping reveals the Clock location/Clock area selects
  and `Clock in` form; clocking in requires both selects and sends no notes.
- Preserve loading/error/offline `role="alert"` states, mobile ≥40px touch
  targets and no horizontal overflow at 390px/1280px.

### P8-T2 Remove employee clock-notes UI; preserve active and manager cards

- Remove the pre-clock-in `Clock notes` textarea, the active-session
  `Clock notes` textarea and the `Save notes` button from the employee Home
  clock card; clock-in/clock-out requests from the employee UI send no notes.
- Keep active-session elapsed/status/breaks/`Clock out` controls, break
  start/end, and backend `PATCH /api/clock/notes`, clock-in/out notes handling
  and timesheet notes unchanged.
- Keep the existing manager Home clock card unchanged (mode radios,
  `Today's shift` select, `Start unscheduled shift`, clock-notes fields,
  `Save notes`), e.g. via an employee-only variant/prop or separate component.

### P8-T3 Acceptance tests, verification, release

- Acceptance Engineer: add the Phase 8 acceptance contract + red E2E tests
  (new spec plus targeted updates to existing `e2e/15-clock.spec.ts`,
  `18-phase3-rbac.spec.ts`, `27-offline.spec.ts`, `28-accessibility.spec.ts`,
  `29-deputy-ui-ux.spec.ts` where they asserted the superseded employee UI),
  commit `test(acceptance): red tests for phase 8 home clock card` on the
  phase branch.
- Implementer: implement P8-T1/P8-T2 to green on the same phase branch, run
  `npm run db:reset`, `npm run gate`, `npm run test:e2e`, `git diff --check`,
  and commit locally (no push/deploy).
- Independent Verifier: grade the exact committed phase HEAD read-only against
  AC-40/AC-41/regression, write `.pipeline/verify-<short-sha>.md`, post the
  verdict on its own issue and mark it `done`.
- Factory Lead: on PASS, update completion docs from verified evidence, merge
  and push the verified HEAD to `main`, watch the GitHub Actions deploy run
  (gate → migrations → Worker build/deploy → smoke), and verify the live
  `https://digipark.digipark.workers.dev` smoke check.

## Phase 8 acceptance contract (adopted at /acceptance, 2026-12-26)

These are the exact implementer-facing interfaces addressed by the Phase 8
red acceptance tests in `e2e/31-phase8-home-clock-card.spec.ts` and the updated
employee assertions in `e2e/15-clock.spec.ts`, `e2e/18-phase3-rbac.spec.ts`,
`e2e/27-offline.spec.ts`, `e2e/28-accessibility.spec.ts` and
`e2e/29-deputy-ui-ux.spec.ts`. They derive from `SPEC.md` AC-40/AC-41, the
Phase 8 tasks P8-T1..P8-T3, the Board decision in `ANSWERS.md` Q-012 and the
"Employee Home clock card decisions" above. All existing Phase 1–7 terms,
schema, seed, APIs, backend clock/notes behavior, acceptance tests and E2E
coverage remain unchanged and must stay green. No specific component prop or
component-API name is required; behavior, accessible roles/labels, stable
hooks and the UI scope (employee Home only) are what the tests pin.

### Employee Home card contract (AC-40)

**Scope.** The simplified note-free card applies to employee Home on both
mobile (≤767px; test viewport 390x844) and desktop (1280x800). Manager Home
keeps the unchanged legacy clock card (AC-41 below). `src/**` remains at the
planning baseline `bd4d9c4` in the acceptance commit.

**Retained hooks and accessible labels.**

- `[data-testid="clock-card"]`, `[data-testid="clock-now"]`,
  `[data-testid="active-clock"]` with `data-on-break="true"|"false"`,
  `[data-testid="clock-elapsed"]`, `[data-testid="clock-break-state"]`
  (`Working` / `On break`), `[data-testid="clock-break-total"]`
  (`Break: N min`), and `[data-testid="clock-error"]` with `role="alert"`.
- Card heading `Clock in / out` (accessible heading `clock in / out`), button
  names `Clock in`, `Start break`, `End break`, `Clock out`,
  `Start unscheduled shift`; select labels `Clock location` and `Clock area`.
- Mobile primary controls (`Start unscheduled shift`, `Clock in`, `Start
  break`, `End break`, `Clock out`) have a rendered height ≥40px; the card has
  no horizontal overflow at 390px and 1280px.

**Scheduled today (≥1 published assigned shift today).**

- The card renders exactly one scheduled line with
  `[data-testid="clock-scheduled-shift"]` whose exact text is
  `{areaName}, {start} – {end}` (en dash U+2013 surrounded by single spaces,
  using existing `formatTime12h` lowercase `am`/`pm`, e.g.
  `Guest Desk, 11:00 am – 3:00 pm`). The chosen shift is the earliest
  `startTime` (tie-break lowest `id`) from the `scheduledShifts` returned by
  `GET /api/clock`; later shifts are not rendered in the card. Tests create a
  later shift first and an earlier shift second to prove selection is by
  start time, not creation order.
- The existing `Clock in` button is visible. There are no mode radios
  (`Scheduled shift` / `Unscheduled shift`), no `Today's shift` label/select
  (nor `#clock-shift`), no `Start unscheduled shift` button, no `Starting in`
  text, no `Start shift` button, no chevron/ellipsis/popup menu (`menu`,
  `more`, `options`, `[aria-haspopup]`, `…`/`⋮`/`›` glyphs), and no selects in
  the scheduled state.
- Clicking `Clock in` posts `POST /api/clock-in` with `{ shiftId:
  <earliest shift id> }` and **omits** the `notes` property. The active
  session has `shiftId` equal to the earliest shift id and `notes === ""`.

**No scheduled shift today.**

- With no active session and no published assigned shift today, the card shows
  the visible exact text `No scheduled shifts` (a `[data-testid="clock-no-shifts"]`
  hook is optional; tests locate the visible text) above an enabled
  `Start unscheduled shift` button (vertical order asserted).
- Before `Start unscheduled shift` is activated, the `Clock location` select,
  `Clock area` select and `Clock in` button are not visible (tests use
  `toBeHidden()`, accepting absent-from-DOM or hidden rendering), and there are
  no mode radios, no `Today's shift` select and no clock-notes UI.
- Activating `Start unscheduled shift` reveals the `Clock location` and
  `Clock area` selects and `Clock in` button. Clocking in requires both
  selections: while missing either, `Clock in` is disabled or clicking it
  creates no active session (and shows a visible alert); tests never accept a
  session created without both selections.
- Successful clock-in posts `POST /api/clock-in` with `{ locationId, areaId }`
  for the selected `Kestrel Pavilion` + area and **omits** both `shiftId` and
  `notes`. The active session has `shiftId === null`, the selected
  location/area ids and `notes === ""`.

**Note-free employee UI (pre-clock-in and active).**

- The employee card never renders a `Clock notes` label/field, any `textarea`,
  or a `Save notes` button in scheduled pre-clock-in, unscheduled revealed,
  active-session (initial or after reload) or post-clock-out states.
- Active view keeps `clock-elapsed` (`Nh NNm`), `clock-break-state`,
  `clock-break-total`, `Start break` / `End break`, and `Clock out`, and
  removes `Clock in`.
- Clicking `Clock out` in the employee UI posts `POST /api/clock-out` **without**
  a `notes` property (no notes override). It creates a pending timesheet entry
  (`status: "pending"`, `source: "clock"`) linked to the earliest `shiftId` for
  scheduled clock-in (or `shiftId: null` for unscheduled), with
  `notes === ""` when no backend notes were set.
- Backend notes remain unchanged and independent: `PATCH /api/clock/notes`
  during an active employee session persists the note on the session, and a
  subsequent UI `Clock out` (with no `notes` override) produces the pending
  entry with that backend-saved note intact.

**Offline behavior.** With `navigator.onLine === false`, the employee clock-in
attempt shows a visible `[data-testid="clock-error"]` with `role="alert"`
matching `/online|network|offline/i`, creates no clock session and queues no
replay after reconnect + reload. `e2e/27-offline.spec.ts` reveals the
unscheduled form via `Start unscheduled shift` before the offline attempt.

### Manager Home preservation and regression (AC-41)

- Manager Home (`maya@kestrel.test`) at both 390x844 and 1280x800 keeps the
  legacy card: visible `Scheduled shift` and `Unscheduled shift` radios,
  `Today's shift` select, pre-clock-in `Clock notes` textarea, `Clock in`
  button; selecting unscheduled shows `Clock location` / `Clock area`; after
  clock-in the active view keeps the `Clock notes` textarea (prefilled with the
  pre-clock-in note) and `Save notes` button; saving notes via UI persists via
  `PATCH /api/clock/notes`, survives reload, and clock-out creates a pending
  entry retaining the saved note.
- Existing backend clock/timesheet API tests (`AC-19/AC-20`, validation, notes
  `PATCH`, RBAC, offline write protection) remain unchanged and passing. All
  existing `tests/acceptance/*.test.mjs` and E2E specs not named below remain
  unchanged. Post-implementation, `npm run db:reset`, `npm run gate` and
  `npm run test:e2e` must pass.

### Test inventory

New spec `e2e/31-phase8-home-clock-card.spec.ts`:

1. `AC-40 / AC-41 employee Home scheduled multiple shifts — mobile 390x844` —
   earliest of two published shifts, forbidden legacy UI/notes absence, mobile
   touch targets/overflow, auto scheduled clock-in request body, active note-free
   state, break start/end, backend notes PATCH surviving UI clock-out, pending
   linked entry with backend-saved note.
2. `AC-40 / AC-41 employee Home scheduled multiple shifts — desktop 1280x800` —
   same scheduled/earliest/note-free lifecycle at desktop with empty notes on
   the pending entry, request bodies omitting notes, no overflow.
3. `AC-40 / AC-41 employee Home no scheduled shifts reveals unscheduled form —
   mobile 390x844` — `No scheduled shifts` above enabled CTA, hidden selects/
   `Clock in` before reveal, reveal on tap, required selections, unscheduled
   request body/`shiftId: null`/empty notes, active note-free state, pending
   `shiftId: null` entry, touch targets/overflow.
4. `AC-40 / AC-41 employee Home no scheduled shifts reveals unscheduled form —
   desktop 1280x800` — same no-shift/reveal/unscheduled lifecycle at desktop.
5. `AC-41 manager Home legacy clock card unchanged — mobile 390x844` — legacy
   radios/select/pre- and active-session notes/`Save notes` persistence and
   entry retention.
6. `AC-41 manager Home legacy clock card unchanged — desktop 1280x800` — same
   manager legacy contract at desktop.

Updated existing specs (only superseded employee assertions; API coverage
unchanged):

- `e2e/15-clock.spec.ts` — API lifecycle/notes test unchanged; mobile UI test
  now uses scheduled auto-clock-in, note-free active UI, empty entry notes, and
  offline scheduled failure; desktop UI test uses no-shift CTA reveal,
  unscheduled note-free clock-in/out and empty notes.
- `e2e/18-phase3-rbac.spec.ts` — manager branch keeps legacy radio/select/
  notes assertions; employee branch asserts no radios/select/notes plus
  scheduled line or `No scheduled shifts` + primary action.
- `e2e/27-offline.spec.ts` — reveals the unscheduled form via `Start
  unscheduled shift` before offline clock-in; alert/no-session/no-replay
  assertions preserved.
- `e2e/28-accessibility.spec.ts` — employee desktop/mobile checks reveal the
  unscheduled form via CTA first (when no shift is scheduled), preserving
  accessible-control, focus-visible, touch-target and no-overflow coverage.
- `e2e/29-deputy-ui-ux.spec.ts` — replaces employee radio assertion with
  no-radio/no-select-before-reveal assertions and CTA reveal of location/area
  selects and `Clock in`, plus notes-UI absence.

### Manual validation (Phase 8 acceptance)

These are subjective/visual checks not encoded as automated assertions and
remain manual for the Independent Verifier/Factory Lead:

1. Visual review of employee Home clock card at 390px and 1280px against the
   Board answers in `ANSWERS.md` Q-012: role + time line only, existing
   `Clock in` styling, no external-reference extras (`Starting in…`, chevron/
   ellipsis, green `Start shift`), readable spacing/contrast and no layout
   regressions.
2. Visual confirmation that manager Home clock card at desktop and mobile is
   unchanged from the Phase 7 baseline, including its mode radios, shift
   select and note controls.
3. On a real handset/emulator, confirm the unscheduled reveal feels clear and
   keyboard/screen-reader labels are announced sensibly; confirm local-time
   display and Sydney DST date boundaries look correct.
4. Independent Verifier grades the committed phase HEAD read-only against
   AC-40/AC-41 + AC-1..AC-39 regression and records the verdict report as
   required by P8-T3.

## Cloudflare hosting decisions (Board answers, 2026-12-25)

Board answers from Paperclip interaction `4f40ac53-84d4-407f-8617-7bfdd6578d99`
on RYA-52 (recorded in `ANSWERS.md` Q-011):

1. **Hosting approach:** Cloudflare **Workers + Cloudflare D1** (Next.js via
   vinext).
2. **Plan/billing:** **Workers Free only** — no monthly charge.
3. **Hostname:** `digipark.workers.dev` — Worker named `digipark` on the free
   `*.workers.dev` URL (exact account subdomain confirmed after connection).
4. **Production data:** **Fresh production DB with a private manager account**
   — no demo seed/`demo1234` accounts; no migration of existing local
   `data/harbourline.db` requested.
5. **Deployment authority:** **Push + auto-deploy after independent verifier
   PASS** — also approves amending the local-only repo/SPEC policy to permit
   the verified push/merge + GitHub Actions deploy path; other release actions
   and secret handling keep their explicit gates.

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

## Phase 7 tasks (completed — verified PASS at 0d8b002)

Phase 7 adds Cloudflare Workers + D1 hosting on top of the merged Phase 1–6
baseline (`origin/main` `ba9c801`). Keep the local Next.js + `node:sqlite`
development path and all AC-1..AC-35 behaviour/tests green; production
Cloudflare path uses vinext + D1 (`DB` binding) and must not rely on
`node:sqlite`/`node:fs` persistence. Board decisions: Workers + D1, Workers
Free, Worker name `digipark` on `*.workers.dev`, fresh production DB with one
private manager account (no demo seed), push + auto-deploy after independent
verifier PASS. Never commit secrets/tokens/bootstrap passwords or D1 dump files.

### P7-T1 Portable async SQL data layer, Node adapter and D1 migrations

- **Scope:** introduce an async SQL interface (e.g. `SqlDatabase` with
  `prepare(sql).bind(...args)`, `first<T>()`, `all<T>()`, `run()`, and atomic
  `batch(statements)`) in `src/lib/db.ts` or a dedicated module. Implement:
  - local Node adapter backed by `node:sqlite` preserving `DATABASE_PATH`,
    `npm run db:reset`, deterministic demo seed and existing test/E2E behavior;
  - Cloudflare D1 adapter backed by the Worker's bound `DB` (accessed without
    statically breaking the local Next.js build/typecheck), with no
    `node:sqlite`/`node:fs` imports on the Worker path;
  - async conversion of every store/session/auth/seed/helper call site and
    every route handler/page/action that consumes them; keep SQL
    parameterised and preserve all validation, RBAC, error shapes and exact
    AC-1..AC-35 semantics;
  - D1-compatible migration SQL files for migrations `001`–`005` (and any
    additive migration needed) plus the local migration runner; applying them
    to a fresh D1 creates all tables, indexes, constraints and triggers;
  - atomic multi-record writes on D1 via `batch` (no interactive
    transactions): clock in/out, breaks, timesheet bulk/review, leave/offer/
    swap approvals, shift publish/duplicate/assignment, pay-run finalise,
    team message creation/reads, etc. must not leave partial writes on
    validation or constraint failure; define and test conflict/rollback
    behavior;
  - keep local demo seed clearly separated from production bootstrap;
    production runtime must never auto-seed demo accounts.
- **Acceptance criteria:** AC-36; regression AC-1..AC-35 (esp. AC-2, AC-3,
  AC-13, AC-19..AC-28, AC-33, AC-34).
- **Automated validation:** `npm run db:reset`; `npm run gate`;
  `npm run test:e2e`; data-layer parity/atomicity tests; `git diff --check`.
- **Dependencies or blockers:** none beyond merged main; coordinate with
  P7-T2 runtime wiring.

### P7-T2 vinext Cloudflare Worker build, config and local preview

- **Scope:** add vinext + Cloudflare build/deploy dependencies and configs on a
  branch that also keeps Next.js local scripts working:
  - `vite.config.ts` with `vinext()` and `@cloudflare/vite-plugin` (RSC
    environment), `cloudflare.config.ts` (or equivalent) targeting Worker
    name `digipark`, D1 binding `DB`, Workers Free-compatible settings, no
    secrets; gitignore generated Cloudflare build/type directories;
  - scripts pinned in the Phase 7 acceptance contract (e.g.
    `npm run build:worker`, local Worker preview/dev command using local D1,
    D1 migration apply local/remote helpers); `npm run build` / `next build`
    remains the local Next.js build for `gate`;
  - Worker runtime access to `env.DB` through `cloudflare:workers` (or
    vinext-supported equivalent) with graceful local Node fallback; ensure
    `node:sqlite`, `node:fs` and other Node-only platform APIs are not used on
    the Worker request path; verify PWA static assets/public files work;
  - local Worker preview against a fresh local D1 smoke-tests `/`, `/login`,
    `/api/health`, login/session, a representative read/write API (persistence
    across restart/request), `/manifest.webmanifest`, `/sw.js`.
- **Acceptance criteria:** AC-37; regression AC-8, AC-34.
- **Automated validation:** `npm run build:worker`; local Worker preview smoke
  against local D1; `npm run gate`; `npm run test:e2e`; `git diff --check`.
- **Dependencies or blockers:** P7-T1 data layer interface; Node 24/npm;
  Cloudflare credentials not required for local build/preview.

### P7-T3 Production bootstrap, secrets handling and health endpoint

- **Scope:**
  - production initialization flow: apply D1 migrations then run an idempotent
    one-time bootstrap creating one manager account (Kestrel Pavilion
    business/settings baseline as required for login) from
    `BOOTSTRAP_MANAGER_EMAIL` + `BOOTSTRAP_MANAGER_PASSWORD` (or hashed
    variant) and profile details via secrets/env; scrypt hash only; refuses
    missing inputs or existing manager; never runs demo seed or creates
    `demo1234` accounts;
  - local/runtime guard ensures demo seed/`db:reset` cannot execute in the
    production Worker path (or is documented/blocked by config/no binding);
  - add unauthenticated `/api/health` returning `{ "status": "ok",
    "database": "ok" }` after a D1 probe with `503` JSON on failure, no
    sensitive data/stack traces;
  - document secret rotation/bootstrap rerun/emergency lockout handling.
- **Acceptance criteria:** AC-38, AC-33, AC-2, AC-3; regression AC-1/AC-4.
- **Automated validation:** bootstrap/idempotency/refusal/health tests on
  isolated DB/D1; `npm run gate`; `npm run test:e2e`; `git diff --check`.
- **Dependencies or blockers:** P7-T1 migrations/data layer; P7-T2 Worker
  binding access.

### P7-T4 GitHub Actions CI/CD, deploy verification and runbook

- **Scope:**
  - add `.github/workflows/deploy.yml` (and any shared workflow steps) on
    `push` to `main` + `workflow_dispatch`: install with `npm ci`, run
    `npm run gate` (fail closed), apply remote D1 migrations
    (`wrangler`/`@vinext/cloudflare` command as pinned), build Worker and
    deploy `digipark` using GitHub Actions secrets
    `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` (least-privilege token:
    Workers Scripts:Edit, D1:Edit, Account Settings:Read; token never logged),
    then smoke-check live `https://digipark.<account>.workers.dev` (health +
    login/PWA) and fail on non-success; document how preview/rollback works;
  - rollback runbook: revert to previous Worker deployment/version via
    wrangler or redeploy previous main commit; D1 migration rollback policy
    (forward-only migrations; restore instructions limited to Workers Free
    recovery window);
  - deployment runbook (`docs/CLOUDFLARE_DEPLOYMENT.md` or README section):
    prerequisites/secrets, initial D1 creation/migration, bootstrap manager,
    first deploy, subsequent auto-deploys after verifier PASS, rollback,
    troubleshooting, free-plan limits and exact live URL confirmation after
    account connection;
  - no secrets committed; `.gitignore` excludes `.dev.vars`, `.env*`, build
    output and local Worker state; tests validate workflow YAML, job order,
    required commands/secrets references and absence of literal credentials.
- **Acceptance criteria:** AC-39, AC-33, AC-34.
- **Automated validation:** workflow/config validation tests; shell/YAML
  syntax checks; `npm run gate`; `npm run test:e2e`; `git diff --check`.
- **Dependencies or blockers:** P7-T2 build command; P7-T3 bootstrap/health;
  live provisioning/execution waits on Cloudflare connection/API token and is
  performed by Factory Lead post-verifier-PASS.

### P7-T5 Docs, full regression and evidence

- **Scope:** update `README.md` (local vs Cloudflare modes, new commands,
  bootstrap/health, deployment/rollback overview, demo-vs-production data),
  `AGENTS.md` (commands, policy/guards), `MAP.md` if layout changes; add
  focused unit/integration/E2E coverage for AC-36..AC-39 and Worker preview
  smoke; run full clean-state validation; verify no secrets/generated DBs/
  `.pipeline`/taste/Cloudflare state tracked; record worker build/preview
  evidence in `.pipeline/implement-phase-7.md` and leave live provisioning/
  deploy to Factory Lead.
- **Acceptance criteria:** AC-36, AC-37, AC-38, AC-39 + regression
  AC-1..AC-35.
- **Automated validation:** `npm run db:reset`; `npm run gate`;
  `npm run test:e2e`; `npm run build:worker`; local Worker preview smoke;
  `git diff --check`; `git status --short`.
- **Dependencies or blockers:** P7-T1–P7-T4.

## Phase 7 acceptance contract (adopted at /acceptance, 2026-12-25)

These are the exact implementer-facing interfaces addressed by the Phase 7 red
acceptance tests in `tests/acceptance/ac-36-data-layer.test.mjs`,
`tests/acceptance/ac-37-worker.test.mjs`,
`tests/acceptance/ac-38-bootstrap-health.test.mjs`,
`tests/acceptance/ac-39-cicd.test.mjs`, shared
`tests/acceptance/phase7-helpers.mjs`, and `e2e/30-phase7-health.spec.ts`. They
derive from `SPEC.md` AC-36..AC-39, the Phase 7 tasks P7-T1..P7-T5, and the
Board hosting decisions in `ANSWERS.md` Q-011. All existing Phase 1–5 terms,
schema, seed, pages, APIs, tests, E2E specs and acceptance contracts remain
unchanged and must stay green. Production hosting is Cloudflare Workers + D1
(Workers Free), Worker `digipark`, D1 binding `DB`, fresh production database
with one private manager account, no demo seed/`demo1234`, and push-to-main
auto-deploy only after Independent Verifier PASS through GitHub Actions.

### Portable async SQL data layer and D1 persistence (AC-36)

**Modules and exports.**

- `src/lib/sql.ts` — platform-neutral async SQL interface; must not import
  `node:sqlite`, `node:fs` or `cloudflare:workers`. Type exports:
  `SqlValue`, `SqlRunResult`, `SqlStatement`, `SqlDatabase`. Runtime export:
  `createD1SqlDatabase(d1Binding): SqlDatabase`.
  - `SqlStatement` methods all return Promises: `bind(...values): SqlStatement`,
    `first<T = Record<string, unknown>>(): Promise<T | null>`,
    `all<T = Record<string, unknown>>(): Promise<T[]>`,
    `run(): Promise<SqlRunResult>`.
  - `SqlRunResult` is normalized to `{ success: boolean; changes: number;
    lastInsertRowid: number }` (`success` true on success; `changes` a
    non-negative integer; `lastInsertRowid` an integer, `0` when no row id).
    The D1 adapter maps D1's `{ success, meta: { changes, last_row_id } }` to
    this shape; `first()` returns the first row or `null`, `all()` returns the
    rows array (unwrapping D1's `{ results, ... }`), `run()` returns the
    normalized result.
  - `SqlDatabase` exports `prepare(sql: string): SqlStatement` and
    `batch(statements: SqlStatement[]): Promise<SqlRunResult[]>`. `batch([])`
    resolves `[]`. `batch` is atomic in order: on success it resolves one
    normalized result per statement in input order; if any statement fails
    (validation, unique/CHECK/FK constraint, etc.) it rejects and leaves the
    database completely unchanged. `createD1SqlDatabase` must pass the bound
    D1 prepared statements to the binding's `d1.batch(...)` so D1 provides
    atomicity; it must not simulate interactive transactions.
- `src/lib/node-sql.ts` — local Node adapter; may import `node:sqlite`,
  `node:fs`, `node:path`. Exports `createNodeSqlDatabase(dbPath: string):
  SqlDatabase`; opens/creates the parent directory and SQLite file, enables
  `PRAGMA foreign_keys = ON`, and implements the same async interface. Its
  `batch` uses an explicit transaction (`BEGIN IMMEDIATE`/`COMMIT`, `ROLLBACK`
  on error) so failed batches roll back all statements. It does not migrate or
  seed by itself.
- `src/lib/db.ts` — local Node/Next entry point (used by local scripts, Next
  dev/build, tests and E2E). Exports `getDatabasePath(): string` (unchanged:
  trimmed `DATABASE_PATH` resolved, else `<cwd>/data/harbourline.db`),
  `getDb(): Promise<SqlDatabase>` and `resetDatabase(dbPath?: string):
  Promise<string>`. `getDb()` opens the local Node adapter, applies pending
  local migrations and preserves existing local auto-migrate/idempotent demo
  seed behavior (deterministic Kestrel Pavilion baseline + Phase 5 seed); it
  must keep the existing Phase 5 acceptance test's no-await `getDb()` call
  passing. `resetDatabase()` drops/recreates the SQLite file at the
  `DATABASE_PATH`/argument path, applies migrations and deterministically seeds
  the demo baseline; `scripts/reset-db.ts` awaits it and `npm run db:reset`
  stays reproducible and idempotent with existing counts/seed (business 1,
  locations 2, areas 4, users 9, employee_profiles 9, Phase 5 rows intact).
  `src/lib/db.ts` must not contain interactive transactions outside the Node
  adapter.
- `src/lib/db-worker.ts` — Worker production entry implementing the same
  `getDb(): Promise<SqlDatabase>` app-facing export. It imports `env` from
  `cloudflare:workers`, wraps `env.DB` with `createD1SqlDatabase`, and never
  imports `src/lib/db.ts`, `src/lib/node-sql.ts`, `src/lib/seed.ts`, or any
  `node:sqlite`/`node:fs` module; it must not reference or run
  `seedDatabaseIfEmpty`/`SEED_PASSWORD`/`demo1234`/demo accounts, and must not
  auto-seed demo data. D1 schema setup is performed by the migration commands
  below before local preview/remote deploy, not by the demo seed.
- `vite.config.ts` must configure `vinext` and the Cloudflare Vite plugin
  (`@cloudflare/vite-plugin`) and alias app DB imports (all `./db` / `@/lib/db`
  consumers in stores/routes) to `src/lib/db-worker.ts` for Worker builds so
  the Worker bundle never resolves the local Node DB adapter. The local
  `next.config.ts` / Next.js build path is unchanged.

**Migrations.**

- Required D1-compatible SQL files under `migrations/`:
  `migrations/001_phase1_foundation.sql`,
  `migrations/002_phase2_rostering.sql`,
  `migrations/003_phase3_timesheets.sql`,
  `migrations/004_phase4_payroll.sql`, `migrations/005_phase5_team.sql`
  (additional additive files, if any, must match
  `^\d{3}_[a-z0-9_]+\.sql$` and sort after 005). Each file contains pure
  SQLite DDL/DML only: no Node code, no `BEGIN`/`COMMIT`/`ROLLBACK`, no
  `PRAGMA`, `VACUUM`, `ATTACH`/`DETACH`, and no modification of `sqlite_*`.
- Applying `001`..`005` (and any additive files) sequentially with
  `PRAGMA foreign_keys = ON` to a fresh SQLite database must succeed and
  produce the complete app schema: every table, named index and SQL
  definition/constraints matching the local schema (including `users.role`
  CHECK, case-insensitive unique `channels.name`, `messages` single-scope
  CHECK, canonical DM pair uniqueness, read-marker uniqueness and all
  foreign-key/cascade definitions). The migration files are the canonical D1
  schema source; the local migration runner in `src/lib/schema.ts`/`db.ts`
  stays compatible with existing Phase 1–5 databases and upgrade paths
  (opening a Phase 4 DB upgrades additively, deterministic seed, no duplicate
  rows) and records `001`..`005` in the `migrations` table.
- Application of migrations: local SQLite via `npm run db:reset` / local
  `getDb()`; local D1 via `npm run db:migrate:local`; remote D1 via
  `npm run db:migrate:remote` (commands pinned below). Migration commands must
  be idempotent (second local run exits 0 without altering data) and never
  run the demo seed.

**Atomic multi-record writes.** All multi-record writes (clock in/out/breaks,
timesheet edits/bulk approval, leave/offer/swap approvals, shift
publish/duplicate/assignment, pay-run finalise, seed, bootstrap, etc.) must
use `batch`/atomic adapter operations rather than interactive transactions in
application stores. A validation or constraint failure must leave no partial
rows (e.g. failed leave approval must leave leave status pending, leave
balance unchanged and no notification row; failed bulk timesheet approval must
leave all entry statuses pending and no notifications). Master/reference
lookups and validation happen before the batch where needed; the batch itself
is all-or-nothing. Parameterised SQL only.

### Worker build, config, local preview and D1 state (AC-37)

**Configs and dependencies.** `package.json` declares
`vinext`, `@vinext/cloudflare`, `cf` and `@cloudflare/vite-plugin` (dependencies
or devDependencies). Required config files: `vite.config.ts` and
`cloudflare.config.ts` (using `cf/config` `defineConfig`/`defineWorker`/
`bindings.d1`). `cloudflare.config.ts` must set Worker `name: "digipark"`, a
D1 binding key `DB` with D1 database name `harbourline`
(`DB: bindings.d1({ name: "harbourline" })`), and a pinned `compatibilityDate`
(`YYYY-MM-DD`). Neither config may contain literal tokens, passwords, private
keys, account IDs or a committed Cloudflare account/database UUID; account
identity comes from `CLOUDFLARE_ACCOUNT_ID` at deploy time. `tsconfig.json`
should include the generated `.cloudflare/types` for strict typecheck if
needed; generated Cloudflare build/type/state directories stay gitignored.

**Pinned npm scripts** (exact script values):

- `"build:worker": "vite build"` — builds the vinext Cloudflare Worker without
  any Cloudflare credentials/account IDs; exits 0 locally; emits deployable
  build output under `dist/` (including non-empty `dist/server/` JavaScript and
  generated Worker/config output). The built Worker output must contain no
  `node:sqlite`, `node:fs` or `DatabaseSync` references.
- `"preview:worker": "tsx scripts/preview-worker.ts"` — runs the built Worker
  locally against local D1 (binding `DB`) on port **3109** by default
  (`WORKER_PREVIEW_PORT` env override, accessible at
  `http://localhost:3109`), using local D1 state under
  `HARBOURLINE_WORKER_STATE_DIR` (default `.tmp/worker-state`) shared with the
  migration/bootstrap scripts. Requires no Cloudflare credentials and must not
  touch a real/local demo SQLite database. Requires `dist/` from
  `build:worker`; exits cleanly on SIGTERM/SIGINT.
- `"db:migrate:local": "tsx scripts/d1-migrate.ts --local"` — applies
  `migrations/*.sql` to the local D1 state in `HARBOURLINE_WORKER_STATE_DIR`
  (default `.tmp/worker-state`) with no Cloudflare credentials; idempotent
  (repeat runs exit 0, no duplicate schema/seed damage); never seeds demo data.
- `"db:migrate:remote": "tsx scripts/d1-migrate.ts --remote"` — applies the
  same migrations to the remote D1 database `harbourline` (binding `DB`) using
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; fails closed non-zero on
  missing credentials or migration error; never seeds demo data.
- `"bootstrap:manager": "tsx scripts/bootstrap-manager.ts"` — one-time
  production manager bootstrap CLI (below); requires exactly one target flag
  `--local` (local D1 state dir) or `--remote` (remote D1 via Cloudflare
  credentials); exits 0 on creation, non-zero on validation/refusal/DB error;
  never prints the password, hash or tokens.
- `"smoke:live": "tsx scripts/smoke-live.ts"` — live post-deploy smoke checker
  reading `WORKER_URL`; GET `${WORKER_URL}/api/health` must return HTTP 200
  with exact JSON `{ "status": "ok", "database": "ok" }`, and GET
  `${WORKER_URL}/login` must return HTTP 200 HTML (no redirect following;
  contains `harbourline`). Any non-200, wrong JSON, redirect, network/parse
  error exits non-zero with a clear message; never prints secrets.
- `"test:worker": "node --test tests/acceptance/ac-37-worker.test.mjs"` —
  targeted Worker smoke/build acceptance test command.
- Existing `dev` (`next dev`), `build` (`next build`), `start`,
  `lint`, `typecheck`, `test`, `test:e2e`, `gate` (`npm run lint && npm run
  typecheck && npm test && npm run build`), `db:reset` remain intact for the
  local Next.js path.

**Local Worker preview smoke harness (pinned expectation).** In an isolated
temp state directory, with Cloudflare credential env vars removed:
`npm run db:migrate:local` twice (both exit 0), then
`npm run bootstrap:manager -- --local` with
`BOOTSTRAP_MANAGER_EMAIL`/`BOOTSTRAP_MANAGER_PASSWORD` (exit 0, no secret
printed; a second run exits non-zero), then `npm run preview:worker` on port
3109. The smoke checks: `/api/health` 200 exact JSON; `/login` 200 HTML;
`/manifest.webmanifest` 200 with name containing `harbourline`
and `short_name` `harbourline`, `display: standalone`,
192x192 + 512x512 + maskable icons; `/sw.js` 200 with
`harbourline-shell-v2`; unauthenticated `/api/dashboard` 401 JSON; login with
the bootstrapped manager returns 200 and sets `harbourline_session` cookie
(HttpOnly, SameSite=Lax, Secure in production); authenticated `/api/dashboard`
200 manager, `/home` 200, `/api/staff` returns exactly the one bootstrapped
manager and no `@kestrel.test` demo accounts; create a channel
(`POST /api/team/channels`) and send a message
(`POST /api/team/channels/[id]/messages`) persist in D1, and after stopping
and restarting `preview:worker` with the same state dir the session and
message remain readable. Commands: `npm run test:worker` (targeted),
`npm test` (all Node tests including the smoke), `npm run build:worker`, and
`npm run gate` (existing local Next.js regression). Playwright E2E remains
`npm run test:e2e` on port 3107 with `.tmp/e2e/harbourline-e2e.db`; Worker
preview uses port 3109 and `HARBOURLINE_WORKER_STATE_DIR` so the two never
collide.

### Production bootstrap and health (AC-38)

**Bootstrap module.** `src/lib/bootstrap.ts` exports
`bootstrapProductionManager(db: SqlDatabase, env: Record<string, string |
undefined>): Promise<{ created: true; userId: number; email: string; role:
"manager" }>`.

- Env contract: `BOOTSTRAP_MANAGER_EMAIL` required (trimmed, valid email
  shape); exactly one of `BOOTSTRAP_MANAGER_PASSWORD` (plaintext, at least 8
  characters) or `BOOTSTRAP_MANAGER_PASSWORD_HASH` (precomputed scrypt hash
  matching `^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$`) required; if both are
  present, missing both, blank/invalid email, short password or invalid hash,
  reject with an `Error` and perform **zero** writes (no partial baseline
  rows). Optional profile env with defaults: `BOOTSTRAP_MANAGER_FIRST_NAME`
  (default `Manager`), `BOOTSTRAP_MANAGER_LAST_NAME` (default `Account`),
  `BOOTSTRAP_MANAGER_PREFERRED_NAME` (default first name),
  `BOOTSTRAP_MANAGER_PHONE` (default empty). Never log/print password, hash or
  tokens; never reference/import/use demo seed/`SEED_PASSWORD`/`demo1234` or
  seeded demo emails.
- On a fresh migrated D1/SQLite DB, bootstrap atomically creates only the
  single-business baseline (if missing: business `Kestrel Pavilion`,
  `Australia/Sydney`, `AUD`, Monday week start; locations `Kestrel Pavilion` /
  `North Quay`; four seeded areas Floor Lead/Guest Desk/Reception/Kitchen with
  existing colours), the one private manager user (`role = 'manager'`,
  `active = 1`, email as provided, password stored only as a salted
  `scrypt$<32hex>$<128hex>` hash via existing `hashPassword`/`verifyPassword`;
  `verifyPassword(password, hash)` true and `verifyPassword("demo1234", hash)`
  false) and the manager's `employee_profiles` row (primary location/area
  valid). Post-conditions on a fresh migrated DB: counts business 1, locations
  2, areas 4, users 1, employee_profiles 1, payroll_settings 1,
  public_holidays 11, tax_brackets 5; news_posts/channels/conversations/
  messages/shifts/leave_requests/timesheet_entries/clock_sessions/sessions all
  0. No demo staff/`@kestrel.test` accounts and no `demo1234` accounts ever.
- Refuses (throws `Error` with actionable message; no row changes) if any
  `manager` user already exists or the email already exists (second run
  refuses; existing manager preserved byte-for-byte). `--local` CLI uses the
  same module against local D1 state after migrations; `--remote` uses remote
  D1 with Cloudflare credentials. Never `db:reset`/demo seed in production.

**Health module/route.** `src/app/api/health/route.ts` exports
`GET(request?: Request): Promise<Response>` (dynamic/uncached). It is
unauthenticated and never requires a session/RBAC guard. It probes the app DB
(`SELECT 1` through the async SQL layer). Healthy response: status 200,
`content-type: application/json`, `cache-control` includes `no-store`, body
exactly `{ "status": "ok", "database": "ok" }`. On any DB open/probe failure:
status 503, JSON content-type, body exactly
`{ "status": "error", "database": "unavailable" }`, with no stack traces,
error messages, filesystem paths, env values, hashes, tokens or secrets.
`e2e/30-phase7-health.spec.ts` exercises the healthy public route on the local
production Next server.

**Docs.** `docs/CLOUDFLARE_DEPLOYMENT.md` (required) and README explain
production bootstrap (`BOOTSTRAP_MANAGER_EMAIL`,
`BOOTSTRAP_MANAGER_PASSWORD`/`BOOTSTRAP_MANAGER_PASSWORD_HASH`,
`npm run bootstrap:manager -- --local|--remote`), that production never runs
`db:reset`/demo seed and never contains `demo1234` accounts, that bootstrap
refuses a second/existing manager, and how to rotate secrets / recover from
emergency lockout.

### CI/CD workflow and runbook (AC-39)

**`.github/workflows/deploy.yml`** (valid YAML, parsed at test time):

- Triggers: `on.push.branches` exactly `["main"]` and `workflow_dispatch`; no
  `pull_request` trigger. `permissions.contents: read`. Workflow-level
  `concurrency` scoped to `github.ref`/`github.workflow` with
  `cancel-in-progress: true`.
- Jobs `gate` and `deploy` (`deploy.needs: [gate]` or `deploy` needs `gate`);
  fail closed everywhere: no `continue-on-error: true`, no `|| true`/`|| exit
  0` swallowing failures, no `if: always()`/`failure()` on smoke. Both jobs use
  `actions/checkout@...` and `actions/setup-node@...` with Node 24.
- `gate` job runs `npm ci` then `npm run gate` (in that order).
- `deploy` job runs in this exact order: `npm ci`; `npm run db:migrate:remote`;
  `npm run build:worker`; `npx @vinext/cloudflare deploy --skip-build`;
  `npm run smoke:live`. The migrate and deploy steps receive both
  `${{ secrets.CLOUDFLARE_API_TOKEN }}` and
  `${{ secrets.CLOUDFLARE_ACCOUNT_ID }}` as environment variables (never
  literal values). The workflow references Worker `digipark` (deploy step
  name/comment/config). The post-deploy smoke step receives `WORKER_URL:
  https://digipark.${{ vars.CLOUDFLARE_WORKERS_SUBDOMAIN }}.workers.dev` (the
  subdomain variable is set after Cloudflare account connection). No committed
  tokens/account IDs/private keys or local env files.
- `smoke:live` fails visibly/non-zero on health non-200, health JSON not exact
  `{status:"ok",database:"ok"}`, login non-200/redirect, network/parse error,
  without printing secrets.

**Runbook `docs/CLOUDFLARE_DEPLOYMENT.md`** must document: prerequisites,
Cloudflare account connection/provisioning and Workers Free plan limits
(500 MB D1, 7-day recovery window/backups), initial D1 database creation
(`cf d1 create` or equivalent) named `harbourline`, D1 binding `DB`, exact
Worker name `digipark`, live URL template
`https://digipark.<workers-subdomain>.workers.dev` (confirmed after account
connection), GitHub Actions secrets `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` (least privilege: Workers Scripts:Edit, D1:Edit,
Account Settings:Read) and repository variable
`CLOUDFLARE_WORKERS_SUBDOMAIN` (workflow `WORKER_URL`), initial deploy and
subsequent push-to-main auto-deploy only after Independent Verifier PASS
(plus manual `workflow_dispatch`), migration commands
(`npm run db:migrate:local`, `npm run db:migrate:remote`), build/verify
commands (`npm run build:worker`, `npm run gate`, `npm run test:e2e`,
`npm run smoke:live`), production manager bootstrap
(`npm run bootstrap:manager -- --local`, `npm run bootstrap:manager --
--remote`, env names, refusal rules, no demo seed/`demo1234`), secret
rotation/bootstrap rerun/emergency lockout handling, rollback to a previous
Worker deployment/version or previous commit/redeploy (`git revert` or
equivalent), forward-only D1 migration policy, and troubleshooting. README
links the runbook and documents the Worker commands/bootstrap env.

**Repository hygiene.** `.gitignore` excludes `.dev.vars`, `.dev.vars.*`
(no secret values), `.env*` (except non-secret `.env.example`), `.cloudflare/`
(generated types/build state), `.wrangler/`, `dist/` (Worker build output),
`.tmp/`/`.tmp/worker-state/`, SQLite/DB files, `node_modules`, `.pipeline/`.
None of those tracked state/secret files may be committed; `git diff --check`
stays clean.

### Test inventory mapping (AC-36..AC-39 + Phase 1–5 regression)

- `tests/acceptance/ac-36-data-layer.test.mjs`: SQL interface exports/D1 +
  Node adapters/batch atomicity; local `DATABASE_PATH`/`db:reset`/async
  `getDb` parity; D1-compatible migration files/schema parity/constraints;
  Worker entry no `node:sqlite`/`node:fs`/demo seed + Vite alias; simulated
  constraint failure rollback for leave approval and timesheet bulk approval.
- `tests/acceptance/ac-37-worker.test.mjs`: config/scripts/deps/secrets;
  credential-free `build:worker` output + bundle scan; local Worker preview
  smoke (migrations, bootstrap, health/login/PWA/auth/API/persistence across
  restart); local Next.js script intactness.
- `tests/acceptance/ac-38-bootstrap-health.test.mjs`: bootstrap module
  validation/scrypt/idempotent refusal/baseline counts/no demo; CLI/Worker
  no-seed/no-print; `/api/health` healthy 200 exact JSON + DB-failure 503 safe
  JSON; docs bootstrap explanation.
- `tests/acceptance/ac-39-cicd.test.mjs`: deploy.yml YAML/triggers/
  concurrency/fail-closed/gating/order/secrets/commands/smoke URL; runbook/
  README required content; `smoke:live` healthy/non-200/wrong-JSON local mock
  behavior; gitignore/tracked hygiene/no literal secrets.
- `e2e/30-phase7-health.spec.ts`: public `/api/health` exact healthy JSON on
  the local production Next server.
- Regression: all existing Phase 1–5 `tests/acceptance/*.test.mjs` and
  `e2e/01`–`e2e/29` specs remain unchanged and must stay green; `npm run
  db:reset`, `npm run gate` (lint, typecheck, all Node tests, local `next
  build`), `npm run test:e2e`, `npm run build:worker`, `npm run test:worker`
  and local Worker preview smoke all pass after implementation.

### Manual validation (Phase 7 acceptance — Factory Lead post-connection)

These require live Cloudflare/GitHub access and cannot be automated by the
Implementer locally; the Factory Lead executes them after Independent Verifier
PASS and Cloudflare connection/token availability:

1. Connect/provision Cloudflare account (Workers Free) and create fresh D1
   database `harbourline`; confirm binding `DB` and Worker `digipark` on the
   account's `*.workers.dev` subdomain; record the exact live URL
   `https://digipark.<workers-subdomain>.workers.dev`.
2. Configure GitHub Actions secrets `CLOUDFLARE_API_TOKEN` (least privilege
   Workers Scripts:Edit, D1:Edit, Account Settings:Read) and
   `CLOUDFLARE_ACCOUNT_ID`, and repository variable
   `CLOUDFLARE_WORKERS_SUBDOMAIN`; verify no secret values appear in repo,
   logs or comments.
3. Run the one-time remote D1 migrations (`npm run db:migrate:remote`) and
   private manager bootstrap (`npm run bootstrap:manager -- --remote` with
   `BOOTSTRAP_MANAGER_EMAIL` + `BOOTSTRAP_MANAGER_PASSWORD` or precomputed
   hash via secure entry); confirm it creates exactly one manager, refuses a
   second run, and production has no demo seed/`demo1234` accounts.
4. Push verified `main` (or approve workflow_dispatch) and watch the GitHub
   Actions deploy workflow: gate, D1 migrations, Worker build, deploy
   `digipark`, and post-deploy smoke check must all succeed; trigger a
   deliberate failure/non-200 smoke check if feasible to confirm visible
   failure/fail-closed behavior.
5. Smoke-test the live URL: `GET /api/health` exact
   `{"status":"ok","database":"ok"}`, `/login` 200, login with the private
   manager, blank/unauthenticated protected route redirects/401, authenticated
   read/write persistence, PWA manifest/service worker/assets; confirm
   `/api/health` exposes no secrets/stack traces.
6. Verify rollback runbook on a previous deployment/commit (or dry-run exact
   documented command) and D1 forward-only recovery policy within the Workers
   Free window; confirm secret rotation/emergency lockout procedure and
   Workers Free limits (500 MB D1, no paid observability) are understood and
   documented. Record live URL, deploy run evidence and rollback command in
   the phase report/issue.
7. Visual/subjective handset + desktop smoke of login/PWA on the live
   workers.dev URL after deployment (no demo credentials shown/accepted in
   production).

## Phase 5 tasks (completed — verified PASS at f78f9a8)

Phase 5 builds on verified Phase 4 (migrations `001`–`004`, `AppShell.tsx`,
`/team` placeholder and `/home` clock/upcoming route, Phase 2 notification
store, Phase 3 clock card and timesheets, Phase 4 payroll, `public/sw.js` shell
precache, `ServiceWorkerRegister.tsx`, existing Phase 1–4 auth/RBAC/validation
conventions and tests). All Phase 5 work stays local on
`factory/phase-5-team-offline-polish`. Dates/timestamps are UTC ISO in SQLite
and rendered/grouped in the business timezone (`Australia/Sydney` default).
Messaging is not real-time: refresh on navigation/action/explicit refresh only;
no websockets/push. Keep Phase 1–4 tests, acceptance contracts, schema and
behaviour intact (additive migration `005` only). Offline caching is read-only
for schedule/timesheets; **no offline mutation queue/sync** — every write must
fail cleanly with an online-only message. Do not push, open a PR or merge.

### P5-T1 Migration 005, team/news schema, seed and pure helpers

- **Scope:** add additive migration `005_phase5_team` (keep Phase 1–4 schema/
  tests intact):
  - `news_posts`: `id, title, body, author_id` (FK users), `created_at,
    updated_at`; seeded deterministic welcome post authored by the seeded
    manager (no random seed IDs).
  - `channels`: `id, name` (non-empty, unique case-insensitively), `created_by`
    (nullable FK users), `created_at, updated_at`; seeded deterministic
    company channel `Team`, accessible to all active users.
  - `channel_members` (optional/auxiliary membership table if needed for
    company-channel access/new users; otherwise contract pins implicit active-
    user access — keep schema/seed compatible with seeded channel) and
    `conversations` (DM 1:1: `id, type` default `'direct'`, unique canonical
    participant pair, `created_at, updated_at`) + `conversation_participants`
    (`conversation_id, user_id`, unique pair, FKs).
  - `messages`: `id, channel_id` (nullable FK), `conversation_id` (nullable
    FK), `author_id` (FK users), `body` (non-empty trimmed text), `created_at,
    updated_at`; CHECK exactly one of channel_id/conversation_id is non-null;
    indexes for channel/conversation + created_at ordering.
  - `read_markers` (per-user per-channel/conversation last read timestamp or
    message id, unique per user+scope, `updated_at`) used to derive unread
    counts.
  - Deterministic seed: welcome news post, `Team` channel with seeded messages
    from seeded users, and a seeded 1:1 DM conversation with seeded messages
    (per SPEC seed requirements); idempotent on reset/re-open; no Phase 1–4
    seed/test breakage.
- **Pure helpers (testable, no DB/React imports — e.g. `src/lib/team.ts`):**
  conversation list filter/count/sort logic (All/Unread/Direct/Channels), unread
  count from messages after a read marker excluding own messages, canonical DM
  pair ordering/lookup helper, news newest-first ordering/validation helpers.
  Exact exported names/interfaces pinned by the Phase 5 acceptance contract.
- **Acceptance criteria:** AC-29, AC-30, AC-33.
- **Automated validation:** `npm test` (migration idempotence/upgrade from
  Phase 4 DB, deterministic seed checks, pure helper unit tests, existing
  Phase 1–4 tests); `npm run db:reset`; `npm run gate`.
- **Manual validation:** `npm run db:reset` clean on existing Phase 4 DB and
  fresh DB; no DB files tracked.
- **Dependencies or blockers:** verified Phase 4 HEAD (`d72d051`).
- **Rollback:** revert P5-T1 commits; migration additive and `db:reset`
  restores baseline.

### P5-T2 News feed and team messaging APIs + Team UI (desktop + mobile)

- **Scope:** authenticated APIs with Phase 1–4 auth/validation/error
  conventions (exact paths pinned in the Phase 5 acceptance contract):
  - News feed: `GET` list newest-first (`author` name, timestamp, title, body);
    manager-only create/edit/delete with non-empty trimmed title/body validation
    (max lengths per contract), employee mutations `403`, unknown id `404`,
    invalid body `400` no partial writes; edits/deletes reflect immediately on
    next fetch; seeded welcome post visible.
  - Messaging: list caller-accessible conversations (all company channels
    visible to active users + caller's own DMs) with last message preview/time
    and per-caller unread counts; filter support for All/Unread/Direct/Channels
    (server or client per contract); manager-only create channel with unique
    non-empty name validation (employee `403`, duplicate `409`); create 1:1 DM
    with another active user (self/inactive rejected, canonical pair reuse or
    `409` per contract); list thread messages ordered oldest-first/newest per
    contract with author/avatar/timestamp; send message (non-empty trimmed body
    max length, persists, updates list/unread, `400`/`403`/`404` as contract);
    mark conversation read/unread reset when opening a thread (persists, own
    only); strict participant/visibility authorization on every read/write —
    DMs inaccessible to non-participants (`403`/`404` without leaking content),
    channels only existing ones, unknown conversation `404`, unauth `401`;
    inactive users rejected as appropriate; no offline write queue.
  - UI: `/team` (desktop) and mobile Team tab — news feed newest-first with
    author/timestamp and manager create/edit/delete controls (forms/dialogs,
    validation errors `role="alert"`, accessible names); messaging
    conversation list with last message/time/unread badge and filter chips
    `All`, `Unread`, `Direct`, `Channels`; thread view with messages
    author/avatar/timestamp, composer send, DM creation with active users,
    manager channel creation; opening resets unread; responsive two-pane
    desktop and stacked mobile; no horizontal overflow 1280px/390px; accessible
    labels/focus/Escape/backdrop; touch targets >=40px.
- **Acceptance criteria:** AC-29, AC-30, AC-3, AC-33, AC-35.
- **Automated validation:** `npm test` (validation, uniqueness, participant/
  role authorization, unread/read persistence, deterministic ordering);
  `npm run test:e2e` (manager news create/edit/delete + employee read-only;
  seeded channel/DM send/read/unread/filter; DM create; non-participant denied;
  employee forbidden manager actions; reload persistence; desktop 1280px +
  mobile 390px no overflow); `npm run gate`.
- **Manual validation:** Team news + messaging desktop two-pane and 390px
  stacked visual review against `deputy_extract_taste/`; keyboard focus/Escape
  dialog checks.
- **Dependencies or blockers:** P5-T1.
- **Rollback:** revert P5-T2 commits; `/team` reverts to placeholder/read-only
  state; seeded rows remain inert.

### P5-T3 Role-aware dashboards/Home for manager and employee

- **Scope:** server-side dashboard aggregations (pure/DB helpers, integer
  cents/minutes) and `/home` UI for both roles (exact data shape pinned in the
  Phase 5 acceptance contract):
  - Manager Home: today's on-shift and scheduled counts (current local day in
    business timezone, published assigned shifts), open shifts count, pending
    approvals breakdown (leave requests pending; accepted offers/swaps awaiting
    manager decision; timesheets pending), current-week (Mon–Sun local week)
    scheduled hours and labour cost = published shifts' payable hours ×
    employee base hourly rate (integer AUD cents, manager profile rate if
    assigned; deterministic rounding), quick links to Schedule, Timesheets,
    Payroll, Leave/Team where role-appropriate; values match underlying data
    and refresh after actions.
  - Employee Home: existing current clock time/clock-in-out card
    (`[data-testid="clock-card"]`) and upcoming published shifts
    (`[data-testid="upcoming-shifts"]`) retained, plus current-week scheduled/
    worked total and pending actions/items for the signed-in employee (own
    pending timesheets/leave/offers/swaps/notifications per contract); manager
    may have both role capabilities where contract specifies; no leakage of
    other employees' private data to employees.
  - Ensure dashboard updates after clock in/out, approval, publish,
    leave/swap decisions on next load/action; no caching of mutation responses.
- **UI:** replace `/home` content for manager and employee with role-aware
  dashboard cards/sections matching desktop/mobile taste; responsive 1280px/
  390px no overflow; accessible headings/labels/keyboard; keep Phase 2/3 Home
  test contracts (clock card, upcoming shifts) intact.
- **Acceptance criteria:** AC-31, AC-12, AC-19, AC-33, AC-35.
- **Automated validation:** `npm test` (aggregation math, today/week bounds
  in timezone, labour cost cents, role scoping/isolation); `npm run test:e2e`
  (manager dashboard counts/costs vs seeded/live data and updates after
  actions; employee dashboard clock card/upcoming/weekly total/pending actions;
  RBAC isolation; desktop/mobile no overflow); `npm run gate`.
- **Manual validation:** Home desktop + 390px visual review against taste;
  confirm dashboard arithmetic against schedule/timesheet data.
- **Dependencies or blockers:** P5-T1, P5-T2 (Team quick links/data); Phase 1–4
  data.
- **Rollback:** revert P5-T3 commits; `/home` reverts to prior Phase 3
  clock/upcoming content.

### P5-T4 Offline PWA caching, offline indicator and write blocking

- **Scope:** upgrade `public/sw.js` (version bump, e.g. shell v2) and client
  integration for AC-32:
  - Precache app shell/manifest/icons/offline fallback as now; keep `/sw.js`
    root-scope service worker registration in production build and dev-safe
    behaviour.
  - Network-first caching of authenticated schedule and timesheet GET responses
    (schedule/calendar/timesheet APIs per contract) — successful online
    responses refresh cache; offline/fetch failure falls back to cached data;
    never cache mutation requests (`POST/PUT/PATCH/DELETE`), auth/login, or
    unrelated API responses; network-first for navigations with offline
    fallback as today.
  - Per-user cache namespacing/isolation: cache keys/names include a per-user
    identifier; caches cleared on logout/session change/version bump so a
    subsequent user never sees prior user's cached schedule/timesheets. Pin
    exact mechanism in contract (e.g. user-namespaced cache prefix + clear
    hook on logout).
  - Offline indicator/banner visible in app shell/views when offline (online/
    offline event handling + initial state), with clear read-only/online-only
    message; cached schedule/timesheet views render last cached data while
    offline.
  - Block/deny write actions while offline across clock in/out/breaks/notes,
    timesheet edits/approvals/manual entries/reopen, payroll mutations, news/
    messaging sends/composer: visible online-only/network error
    (`role="alert"`/message matching `/online|network|offline/i`), no optimistic
    local state mutation, no queued replay after reconnect; existing Phase 3
    offline clock checks remain green.
  - Playwright tests in production build context (`context.setOffline(true)` /
    route abort simulation) covering: online load caches schedule + timesheets;
    offline navigation/views show cached data + offline indicator; offline
    writes fail visibly and mutate nothing/queue nothing; online refresh updates
    cache; logout clears user cache and another user sees no cached data.
- **Acceptance criteria:** AC-32, AC-8, AC-19 (offline writes), AC-33, AC-35.
- **Automated validation:** `npm test` (SW/cache-helper logic where pure,
  existing PWA tests updated compatibly); `npm run test:e2e`
  (offline production-build cache/read-only/write-block/isolation/logout-clear
  flows); `npm run gate`.
- **Manual validation:** install/load PWA in Chromium, go offline after viewing
  schedule/timesheets, verify cached read-only views + indicator + failed
  writes; confirm cache cleared on logout and online refresh.
- **Dependencies or blockers:** P5-T1–P5-T3 (Team/dashboard writes included in
  online-only blocking); Phase 1–4 pages/APIs.
- **Rollback:** revert P5-T4 commits; service worker returns to shell-only
  precache; no offline mutation queue exists at any point.

### P5-T5 Accessibility hardening, final regression, docs and PR-readiness evidence

- **Scope:** final Phase 5 quality gate for the whole app:
  - Accessibility pass (AC-35) across main flows — login, schedule, clock,
    timesheet, payroll, messaging/news, dashboards, dialogs/popovers: labels,
    keyboard reachability, visible `:focus-visible`, dialog/popover focus trap/
    Escape/backdrop/restore, reduced-motion, non-colour status cues, mobile
    primary touch targets >=40px; fix gaps found; add automated accessible-name
    and keyboard checks on main flows including messaging/news.
  - Consolidate/extend unit + E2E coverage for AC-29..AC-32, AC-35 (desktop
    1280px + mobile 390px); explicit auth/RBAC/participant/own-resource tests
    on every new endpoint/page; verify offline write blocking has no queue;
    verify all Phase 1–4 tests/contracts unchanged and green.
  - Update `README.md` (Team news/messaging usage, dashboard overview, offline
    PWA behavior/online-only writes and cache isolation, demo accounts,
    payroll estimate-only disclaimers, walkthrough) and `AGENTS.md` if commands
    or notes change; `git diff --check`; no secrets/generated DBs/`.pipeline`/
    taste files tracked.
  - Full local gate from clean state: `npm run db:reset`, `npm run gate`,
    `npm run test:e2e`, `git diff --check`, `git status --short`; record
    manual validation evidence and prepare the PR-readiness summary for the
    assessment-only Independent Verifier review on the final phase HEAD (no
    push/PR/merge; explicit Board approval required before release actions).
- **Acceptance criteria:** AC-29, AC-30, AC-31, AC-32, AC-35 + regression
  AC-1..AC-28, AC-33, AC-34.
- **Automated validation:** `npm run db:reset`; `npm run gate`;
  `npm run test:e2e`; `git diff --check`; `git status --short`.
- **Manual validation:** manager + employee walkthrough from fresh `db:reset`
  (news CRUD, channel/DM messaging/unread/filters/authorization, dashboards,
  offline PWA read-only + online-only writes + logout cache clear, payroll
  spot-check, accessibility keyboard pass); desktop 1280px + handset 390px
  visual/taste review; confirm no horizontal overflow or untracked junk.
- **Dependencies or blockers:** P5-T1–P5-T4.
- **Rollback:** revert specific task commits; final Phase 5 rollback is
  reverting all `factory/phase-5-team-offline-polish` commits locally.

## Phase 5 acceptance contract (adopted at /acceptance, 2026-12-25)

These are the exact test-harness interfaces addressed by the Phase 5 red
acceptance tests in `tests/acceptance/ac-29-to-32-schema.test.mjs`,
`tests/acceptance/ac-29-to-32-domain.test.mjs` and `e2e/24`–`e2e/28` (plus
shared `e2e/support/phase5.ts`). They derive from `SPEC.md` AC-29..AC-32 and
AC-35 (plus AC-3/AC-18/AC-33 and Phase 1–4 regression) and P5-T1..P5-T5; the
Implementer must wire the app to them without changing product scope. Dates
are local `Australia/Sydney` calendar dates `YYYY-MM-DD`; timestamps stored
and returned as UTC ISO-8601 strings (`...Z`); money is integer AUD cents and
durations integer minutes. All API errors use the Phase 1 consistent
`{ "error": string }` JSON shape with `400/401/403/404/409` and never leak
stacks/hashes/tokens/passwords. Unknown keys in mutation bodies are rejected
`400`; malformed JSON `400`; malformed path ids `400`; unknown numeric ids
`404`. Phase 1–4 schema, seed, pages, APIs, testids and acceptance contracts
remain intact; changes are additive.

### Schema (migration `005_phase5_team`)

`npm run db:reset` on a fresh DB or an existing Phase 4 DB must apply
`005_phase5_team` additively (row in `migrations`) without changing existing
Phase 1–4 tables/seed/counts (`business` 1, `locations` 2, `areas` 4, `users`
9, `employee_profiles` 9, `payroll_settings` 1, `public_holidays` 11,
`tax_brackets` 5). Opening a Phase 4 DB via `getDb()`/`db:reset` must upgrade
and seed Phase 5 rows idempotently (no duplicate users or seeded rows on
repeat open/reset). New tables/columns/constraints/indexes (extra columns/
indexes allowed; required elements pinned):

- `news_posts`: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `title TEXT NOT NULL`
  (CHECK `length(trim(title)) > 0`), `body TEXT NOT NULL` (CHECK
  `length(trim(body)) > 0`), `author_id INTEGER NOT NULL REFERENCES users(id)`,
  `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`.
- `channels`: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `name TEXT NOT NULL`
  (non-empty trimmed CHECK; unique case-insensitively via `COLLATE NOCASE`
  unique constraint/index), `created_by INTEGER REFERENCES users(id)`,
  `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`. Company-channel
  access is implicit for all active users; no membership table is required.
- `conversations`: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `type TEXT NOT NULL
  DEFAULT 'direct' CHECK (type IN ('direct'))`, `user_low_id INTEGER NOT NULL
  REFERENCES users(id)`, `user_high_id INTEGER NOT NULL REFERENCES users(id)`,
  `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, CHECK
  `user_low_id < user_high_id`, and a unique index/constraint on
  `(user_low_id, user_high_id)` (canonical 1:1 DM pair).
- `conversation_participants`: `conversation_id INTEGER NOT NULL REFERENCES
  conversations(id) ON DELETE CASCADE`, `user_id INTEGER NOT NULL REFERENCES
  users(id)`, unique `(conversation_id, user_id)` (PK or unique index).
- `messages`: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `channel_id INTEGER
  REFERENCES channels(id) ON DELETE CASCADE`, `conversation_id INTEGER
  REFERENCES conversations(id) ON DELETE CASCADE`, `author_id INTEGER NOT NULL
  REFERENCES users(id)`, `body TEXT NOT NULL` (CHECK `length(trim(body)) > 0`),
  `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, CHECK exactly one of
  `channel_id`/`conversation_id` is non-null. Indexes on
  `(channel_id, created_at)` and `(conversation_id, created_at)`.
- `read_markers`: `id INTEGER PRIMARY KEY AUTOINCREMENT`, `user_id INTEGER NOT
  NULL REFERENCES users(id) ON DELETE CASCADE`, `channel_id INTEGER REFERENCES
  channels(id) ON DELETE CASCADE`, `conversation_id INTEGER REFERENCES
  conversations(id) ON DELETE CASCADE`, `last_read_message_id INTEGER`,
  `last_read_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, CHECK exactly one
  of `channel_id`/`conversation_id` is non-null, unique `(user_id, channel_id)`
  and unique `(user_id, conversation_id)`.
- Cascade behavior: deleting a channel/conversation cascades its
  messages/participants/read markers (tests open SQLite with
  `PRAGMA foreign_keys = ON`).
- **Deterministic seed** (fresh reset and Phase 4 upgrade alike; timestamps
  exact, no random IDs):
  - `news_posts` id `1`: title `"Welcome to the Kestrel Pavilion team hub"`,
    body `"Share updates, announcements and team news here. Say hello in the
    Team channel."`, `author_id = 1` (seeded manager Maya), `created_at =
    updated_at = "2026-12-24T00:00:00.000Z"`.
  - `channels` id `1`: name `"Team"`, `created_by = 1`, `created_at =
    updated_at = "2026-12-24T00:00:00.000Z"`.
  - Channel messages (channel id `1`):
    - id `1`, `author_id = 1`, body `"Welcome to the Team channel — share
      shift notes and updates here."`, created/updated
      `"2026-12-24T00:00:01.000Z"`;
    - id `2`, `author_id = 2` (Owen), body `"Thanks Maya — ready for the
      weekend roster."`, created/updated `"2026-12-24T00:00:02.000Z"`.
  - Seeded DM conversation (conversation id `1`, `type = 'direct'`,
    `user_low_id = 1`, `user_high_id = 2`, created/updated
    `"2026-12-24T00:00:00.000Z"`) with participants `(1, 1)` and `(1, 2)`
    and DM messages:
    - id `3`, `author_id = 2`, body `"Hi Maya, can you confirm my Friday
      shift?"`, created/updated `"2026-12-24T00:00:03.000Z"`;
    - id `4`, `author_id = 1`, body `"Confirmed — see you Friday at 9:00 am."`,
      created/updated `"2026-12-24T00:00:04.000Z"`.
  - `read_markers` is empty after seed (unread counts derive deterministically
    from seeded messages).

### Pure helpers

**`src/lib/team.ts`** (no DB/React imports) exports:

- Constants `NEWS_TITLE_MAX_LENGTH = 120`, `NEWS_BODY_MAX_LENGTH = 5000`,
  `CHANNEL_NAME_MAX_LENGTH = 80`, `MESSAGE_BODY_MAX_LENGTH = 2000`,
  `CONVERSATION_FILTERS = ["all", "unread", "direct", "channels"]`.
- `canonicalDmPair(userA: number, userB: number): { lowUserId: number;
  highUserId: number }` — validates both are positive safe integers and
  distinct (throws `Error` otherwise); returns min/max in `lowUserId`/
  `highUserId`.
- `countUnreadMessages(messages: Array<{ id: number; authorId: number }>,
  options: { userId: number; lastReadMessageId?: number | null }): number` —
  counts messages with `authorId !== userId` and `id > (lastReadMessageId ??
  0)`; own messages never unread.
- `filterConversations<T extends { kind: "channel" | "direct"; unreadCount:
  number }>(conversations: T[], filter: "all" | "unread" | "direct" |
  "channels"): T[]` — returns a new array, never mutates input; `all` returns
  all, `unread` keeps `unreadCount > 0`, `direct` keeps `kind === "direct"`,
  `channels` keeps `kind === "channel"`; unknown filter throws `Error`.
- `sortConversations<T extends { lastMessageAt: string; id: number }>(items:
  T[]): T[]` — new array sorted `lastMessageAt DESC, id DESC`.
- `sortNewsPosts<T extends { createdAt: string; id: number }>(posts: T[]): T[]`
  — new array sorted `createdAt DESC, id DESC` (newest-first).
- `sortMessages<T extends { createdAt: string; id: number }>(messages: T[]):
  T[]` — new array sorted `createdAt ASC, id ASC` (oldest-first).
- `normalizeNewsPostInput(input: { title: unknown; body: unknown }): { title:
  string; body: string }` — trims, requires non-empty strings within max
  lengths, throws `Error` otherwise.
- `normalizeChannelName(value: unknown): string` — trims, non-empty, max 80,
  throws `Error` otherwise.
- `normalizeMessageBody(value: unknown): string` — trims, non-empty, max 2000,
  throws `Error` otherwise.

**`src/lib/dashboard.ts`** (pure; no DB/React imports; may import pure
`./rostering`) exports:

- `getDashboardDateBounds(today: string, weekStart?: string): { today,
  weekStart, weekEnd }` — returns `today` plus inclusive Mon–Sun (or configured
  week-start weekday) week bounds using local calendar dates; e.g.
  `("2026-12-25")` → `{ today: "2026-12-25", weekStart: "2026-12-21", weekEnd:
  "2026-12-27" }`; optional `"sunday"` → `2026-12-20`..`2026-12-26`.
- `calculateManagerShiftMetrics({ shifts, today, nowTime, weekStart })` where
  `shifts` is `Array<{ id?: number; employeeId: number | null; status:
  "draft" | "published"; workDate: string; startTime: string; endTime:
  string; breakMinutes: number; hourlyRateCents: number | null }>` and
  `nowTime` is local `HH:MM` (default may be current local time). Returns
  `{ onShiftToday, scheduledToday, openShifts, week: { scheduledMinutes,
  labourCostCents, publishedShiftCount } }`; never mutates input:
  - `scheduledToday` = count of published, assigned (`employeeId !== null`)
    shifts with `workDate === today`.
  - `onShiftToday` = count of those same today shifts whose local time window
    contains `nowTime`: for `endTime > startTime`, `start <= now < end`; for
    overnight (`endTime < startTime`) on its work date, `now >= start`
    (end-exclusive normal window; `nowTime === endTime` is not on shift).
  - `openShifts` = published shifts with `employeeId === null` and `workDate
    >= today`.
  - `week` covers `weekStart .. weekStart + 6` inclusive; includes only
    published, assigned shifts: `publishedShiftCount` = count;
    `scheduledMinutes` = sum of payable minutes (`shiftSpanMinutes(start,
    end) - breakMinutes`, clamped non-negative, overnight spans wrap past
    midnight); `labourCostCents` = sum over shifts of half-up
    `payableMinutes × (hourlyRateCents ?? 0) / 60` using
    `floor((2 * numerator + denominator) / (2 * denominator))` per shift.
- `calculateEmployeeWeekSummary({ employeeId, weekStart, shifts, entries })`
  where `entries` are `{ id?: number; employeeId: number; workDate: string;
  payableMinutes: number; status: "pending" | "approved" | "rejected" }`;
  returns `{ scheduledMinutes, workedMinutes }` — scheduled = payable minutes
  of the employee's published assigned shifts in the week; worked = sum of
  `payableMinutes` of the employee's `pending`/`approved` entries in the week
  (`rejected`/out-of-week/other-employee excluded).

**`src/lib/offline.ts`** (pure, no DB/React imports) exports:

- `SHELL_CACHE_NAME = "harbourline-shell-v2"`, `USER_CACHE_PREFIX =
  "harbourline-user-"`, `USER_CACHE_VERSION = "v2"`,
  `CACHEABLE_API_PATHS = ["/api/schedule", "/api/calendar", "/api/timesheets"]`,
  `ONLINE_ONLY_MESSAGE` matching `/offline/i` and `/online/i` (pinned:
  `"You are offline. This action requires an online connection."`).
- `userCacheName(userId: number): string` → `"harbourline-user-<id>-v2"`;
  validates positive integer, throws `Error` otherwise.
- `isUserCacheName(name: string): boolean` — true only for
  `harbourline-user-<digits>-v2` (case-sensitive).
- `isCacheableApiRequest(method: string, pathname: string): boolean` — true
  only when `method.toUpperCase() === "GET"` and `pathname` is exactly one of
  `CACHEABLE_API_PATHS`; all other API paths/mutations false.

### HTTP/API contract

All endpoints require the Phase 1 session cookie (`harbourline_session`);
unauthenticated calls return `401` JSON. Inactive users cannot authenticate
(session invalid `401`). Manager-only mutations return `403` to employees
without changing data. All errors use `{ error: string }`; invalid payloads
make no partial writes. Every message/news/channel/conversation endpoint rejects
unknown body keys `400`, malformed JSON `400`, malformed numeric ids `400`.

**News JSON**: `{ id, title, body, authorId, authorName, createdAt, updatedAt }`
where `authorName` = profile preferredName if non-empty else `firstName
lastName`.

- `GET /api/news` (auth) → `200 { posts: NewsPost[] }` sorted
  `createdAt DESC, id DESC` (newest-first); seeded welcome post visible.
- `POST /api/news` (manager only) body `{ title, body }` — trimmed non-empty
  title max 120, body max 5000 → `201 { post }` (author = session user,
  `createdAt`/`updatedAt` UTC ISO).
- `PATCH /api/news/[id]` (manager only) body non-empty subset of `{ title?,
  body? }`; same validation; unknown id `404` → `200 { post }` with updated
  fields persisted immediately.
- `DELETE /api/news/[id]` (manager only) → `200 { deleted: true, id }`;
  unknown id `404`; next `GET /api/news` omits it.

**Conversation summary JSON** (returned by list and DM create):
`{ id, kind: "channel" | "direct", name, otherUserId: number | null,
otherUserName: string | null, lastMessage: { id, body, authorId, authorName,
createdAt } | null, lastMessageAt, unreadCount }`.
- `kind = "channel"` uses channel `id` as `id`, channel name as `name`,
  `otherUserId = null`, `otherUserName = null`; all active users see every
  company channel.
- `kind = "direct"` uses conversation `id` as `id`, the other participant's
  display name (`preferredName || "First Last"`) as `name`, that user's id as
  `otherUserId`/name as `otherUserName`.
- `lastMessage` is the newest message in the scope (or null if none);
  `lastMessageAt` is `lastMessage.createdAt` or the channel/conversation
  `createdAt`; `unreadCount` uses `countUnreadMessages` with the caller's
  `read_markers.last_read_message_id` for that scope (own messages never
  unread).

- `GET /api/team/conversations` (auth) optional query `filter=all|unread|direct|channels`
  (default `all`; invalid `400`) → `200 { conversations: ConversationSummary[]
  }` containing all company channels plus only the caller's own DMs, filtered
  and sorted `lastMessageAt DESC, id DESC` (`sortConversations` +
  `filterConversations`).
- `POST /api/team/channels` (manager only) body `{ name }` (trimmed non-empty
  max 80; duplicate case-insensitive incl. `Team` → `409`; employee `403`) →
  `201 { channel: { id, name, createdBy, createdAt, updatedAt } }`. New
  channel immediately appears for all active users in conversation lists with
  `lastMessage: null`, `unreadCount: 0`, `lastMessageAt: createdAt`.
- `GET /api/team/channels/[id]/messages` (auth) → `200 { channel: { id, name
  }, messages: Message[] }` ordered `createdAt ASC, id ASC`; unknown/malformed
  channel id → `404`/`400`.
- `POST /api/team/channels/[id]/messages` (auth) body `{ body }` trimmed
  non-empty max 2000 → `201 { message }` (author = session user); unknown
  channel `404`; invalid `400` no write.
- `POST /api/team/channels/[id]/read` (auth) body `{}` → `200 { read: true,
  channelId, lastReadMessageId, lastReadAt }`; upserts the caller's
  `read_markers` row for that channel to the maximum message id currently in
  the channel (null when empty) and server time; unknown channel `404`.
- `POST /api/team/conversations` (auth) body `{ userId }` (target positive
  integer): self, unknown user, or inactive user → `400`;
  canonical pair `canonicalDmPair`; if an existing direct conversation for the
  pair exists return `200 { conversation: ConversationSummary, created: false
  }` reusing the same id with no new rows; otherwise create conversation +
  both `conversation_participants` rows atomically and return `201 {
  conversation, created: true }`.
- `GET /api/team/conversations/[id]/messages` (auth, participant only) →
  `200 { conversation: { id, kind: "direct", name, otherUserId,
  otherUserName }, messages: Message[] }` ordered `createdAt ASC, id ASC`;
  existing DM for non-participant → `403` or `404` with no message content
  leaked; unknown conversation `404`; malformed id `400`.
- `POST /api/team/conversations/[id]/messages` (auth, participant only) body
  `{ body }` trimmed non-empty max 2000; inactive other participant rejected
  `400`; → `201 { message }`; non-participant `403`/`404`; unknown `404`;
  invalid `400` no write.
- `POST /api/team/conversations/[id]/read` (auth, participant only) body `{}`
  → `200 { read: true, conversationId, lastReadMessageId, lastReadAt }`;
  non-participant `403`/`404`; unknown `404`.

**Message JSON**: `{ id, channelId: number | null, conversationId: number |
null, authorId, authorName, body, createdAt, updatedAt }`. Sending updates the
conversation list last message/time and increments unread for other
participants (not the author); opening/marking read resets caller unread to 0
and persists across reloads. Messaging is not real-time (no websockets/push;
refresh on navigation/action).

**Dashboard API** — `GET /api/dashboard` (auth) → `200` role-scoped payload for
the signed-in user (server derives `role/today/weekBounds` in business
timezone, default `Australia/Sydney` Monday week start):
- Manager: `{ role: "manager", today, weekStart, weekEnd, manager: {
  onShiftToday, scheduledToday, openShifts, pendingApprovals: { leave, offers,
  swaps, timesheets, total }, week: { scheduledMinutes, labourCostCents,
  publishedShiftCount } } }` (no `employee` property).
- Employee: `{ role: "employee", today, weekStart, weekEnd, employee: { week: {
  scheduledMinutes, workedMinutes }, pendingActions: { timesheets, leave,
  offers, swaps, notifications, total } } }` (no `manager` property).
- Manager aggregation definitions: `onShiftToday`/`scheduledToday`/
  `openShifts`/`week` exactly as `calculateManagerShiftMetrics` over the
  `shifts` table with employee base rate from `employee_profiles.hourly_rate_cents`
  (manager profile rate used when a manager is assigned; missing profile rate
  contributes 0 cents); `pendingApprovals.leave` = `leave_requests` status
  `pending`; `.offers` = `shift_offers` status `accepted`; `.swaps` =
  `shift_swaps` status `accepted`; `.timesheets` = `timesheet_entries` status
  `pending`; `.total` = sum of the four categories.
- Employee aggregation definitions: `week.scheduledMinutes`/`workedMinutes`
  as `calculateEmployeeWeekSummary` for only the signed-in employee;
  `pendingActions.timesheets` = own `timesheet_entries` status `pending`;
  `.leave` = own `leave_requests` status `pending`; `.offers` = `shift_offers`
  where (`original_employee_id = user` OR `target_employee_id = user`) AND
  status IN (`pending`, `accepted`); `.swaps` = `shift_swaps` where
  (`requester_id = user` OR `target_employee_id = user`) AND status IN
  (`pending`, `accepted`); `.notifications` = own `notifications` with
  `read_at IS NULL`; `.total` = sum of the five categories. Values are live on
  each request/navigation (no cached mutation responses) and update after
  clock in/out, approvals, shift publish and leave/swap decisions.

### UI, responsive and accessibility contract (AC-29..AC-32, AC-35)

All authenticated pages retain the Phase 1–4 shell (`h1`, role nav,
focus-visible, accessible dialogs/popovers, `role="alert"` errors, no
horizontal overflow at 1280px/390px, mobile primary touch targets >= 40px).
Existing `/home` testids `[data-testid="clock-card"]` (including
`clock-now`), radios `Scheduled shift`/`Unscheduled shift`, `Clock in` button,
`[data-testid="upcoming-shifts"]`/`[data-testid="upcoming-shift"]` must remain
on both roles (Phase 2/3 regression).

**`/team` (desktop 1280px + mobile 390px):** root `[data-testid="team-page"]`
with `h1` including `Team`.
- **News** `[data-testid="news-feed"]`: posts `[data-testid="news-post"]
  [data-news-id]` rendered newest-first with `[data-testid="news-title"]`,
  `[data-testid="news-body"]`, `[data-testid="news-author"]` (author name),
  `[data-testid="news-timestamp"]` (`<time dateTime>` with readable text).
  Empty state `[data-testid="news-empty"]` matching `/no news|no
  announcements/i`. Manager only: button `[data-testid="news-new-button"]`
  accessible name `New announcement`, and per-post buttons `Edit` / `Delete`;
  employees must not see these controls. `New announcement` / `Edit` open a
  `role="dialog"` `aria-modal="true"` accessible name `New announcement` /
  `Edit announcement` with labelled `Title` input and `Body` textarea, buttons
  `Save announcement` and `Cancel`, error element `[data-testid="news-error"]`
  `role="alert"` inside the dialog (blank/too-long input keeps dialog open,
  shows visible alert, writes nothing). Valid save closes dialog and updates
  the feed immediately; reload persists. `Delete` deletes directly (no
  confirmation dialog) and removes the post; API failure shows
  `[data-testid="news-error"]` role="alert" without optimistic deletion.
- **Messaging** `[data-testid="messaging"]`: filter chips in a group
  (`aria-label` including `filter`) with buttons `[data-testid="filter-chip"]
  [data-filter="all|unread|direct|channels"]` accessible names `All`,
  `Unread`, `Direct`, `Channels` and `aria-pressed` reflecting selection;
  clicking refetches/filters the list. Conversation list
  `[data-testid="conversation-list"]` rows `[data-testid="conversation-item"]
  [data-conversation-kind="channel|direct"][data-conversation-id]` (ordered as
  API) showing `[data-testid="conversation-name"]`,
  `[data-testid="conversation-preview"]` (last message body or
  `No messages yet`), `[data-testid="conversation-time"]` (`<time dateTime>`)
  and `[data-testid="conversation-unread"]` with visible numeric badge text
  when `unreadCount > 0` (absent when 0); active row has `data-active="true"`.
  Empty filtered list `[data-testid="conversation-empty"]` matching `/no
  conversations/i`. Thread `[data-testid="thread"]` with
  `[data-testid="thread-title"]` (conversation name), messages
  `[data-testid="thread-messages"]` items `[data-testid="message"]
  [data-message-id][data-author-id]` ordered oldest-first with
  `[data-testid="message-author"]`, `[data-testid="message-avatar"]` (visible
  non-empty initials), `[data-testid="message-timestamp"]` (`<time
  dateTime>`), `[data-testid="message-body"]`. Composer: labelled textarea
  `[data-testid="message-input"]` accessible name `Message`, button
  `[data-testid="message-send"]` accessible name `Send` (desktop + mobile;
  >= 40px on mobile). Sending empty/whitespace shows
  `[data-testid="messaging-error"]` role="alert" with no write; valid send
  clears input, appends to thread, updates list preview/time/order, persists
  reload. Opening a thread calls the read endpoint and resets its unread badge
  to 0 (persists reload). Button `New direct message` (all roles) opens
  dialog accessible name `New direct message` with labelled select `Teammate`
  (option values = active user ids, excluding self) and buttons `Start
  conversation` / `Cancel`; valid selection creates/reuses DM, closes dialog,
  opens/shows conversation; validation error `role="alert"` inside dialog.
  Manager only button `New channel` opens dialog accessible name `New
  channel` with labelled input `Channel name` and buttons `Create channel` /
  `Cancel`; duplicate/blank name shows `role="alert"` inside dialog and writes
  nothing; success adds/selects channel. Employees never see `New channel`.
  Messaging errors use `[data-testid="messaging-error"]` `role="alert"`.
  Desktop uses a two-pane list/thread layout; mobile 390px stacks without
  horizontal overflow. Non-participant DMs never appear in another user's
  list and direct URL/API access is denied without content.

**`/home` (desktop 1280px + mobile 390px):**
- Manager root `[data-testid="manager-dashboard"]` (no
  `[data-testid="employee-dashboard"]`) with labelled stats: today's
  `[data-testid="dashboard-onshift-count"]`,
  `[data-testid="dashboard-scheduled-count"]`,
  `[data-testid="dashboard-open-shifts-count"]`; pending approvals
  `[data-testid="dashboard-pending-leave"]`,
  `[data-testid="dashboard-pending-offers"]`,
  `[data-testid="dashboard-pending-swaps"]`,
  `[data-testid="dashboard-pending-timesheets"]`,
  `[data-testid="dashboard-pending-total"]`; current-week
  `[data-testid="dashboard-week-hours"][data-minutes="<int>"]` showing hours
  text and `[data-testid="dashboard-labour-cost"][data-cents="<int>"]`
  showing `$X.XX`; quick links `[data-testid="dashboard-quick-links"]`
  containing links Schedule (`/schedule`), Timesheets (`/timesheets`),
  Payroll (`/payroll`), Leave (`/leave`), Team (`/team`). Values match
  `GET /api/dashboard` and update on next load/action.
- Employee root `[data-testid="employee-dashboard"]` (no
  `[data-testid="manager-dashboard"]`) retaining `[data-testid="clock-card"]`
  and `[data-testid="upcoming-shifts"]`, plus
  `[data-testid="dashboard-employee-week-scheduled"][data-minutes]`,
  `[data-testid="dashboard-employee-week-worked"][data-minutes]`, pending
  actions `[data-testid="dashboard-employee-pending-timesheets"]`,
  `...-leave`, `...-offers`, `...-swaps`, `...-notifications`,
  `...-pending-total` with visible numeric text; upcoming published shifts
  only (drafts excluded) matching underlying data and updated after actions.
- Role isolation: manager Home exposes only manager dashboard data; employee
  Home exposes only own employee dashboard data and never other employees'
  counts/timesheets/leave.

**Accessibility and interaction (AC-35):** all new inputs have visible/
associated labels or accessible names; filter chips use `aria-pressed`;
dialogs/popovers (`New announcement`, `Edit announcement`, `New channel`,
`New direct message`) move focus inside, trap Tab, close on Escape and backdrop
click, and restore focus to the trigger; controls are keyboard reachable with
visible `:focus-visible` outline (not removed); status/unread/error states
carry text (not colour only); `prefers-reduced-motion: reduce` reduces
transition/animation durations (<= 0.01ms) on interactive elements; mobile
primary controls/chips/new/send/dialog buttons are at least 40px tall/wide;
no horizontal overflow at 1280px or 390px on `/team` and `/home`; existing
Phase 1–4 pages keep their accessible names and behaviours.

### Offline PWA contract (AC-32)

- **Service worker + caches:** `public/sw.js` is served at scope `/`, bumps
  the shell cache to `harbourline-shell-v2`, precaches the existing shell
  assets (offline fallback, manifest, icons) and on `activate` deletes stale
  `harbourline-*` caches (including old `harbourline-shell-v1`) while claiming
  clients. Authenticated data caches are named per user
  `harbourline-user-<userId>-v2` via `userCacheName`. Registration behavior
  stays Phase 1-compatible: production keeps registering `/sw.js` at scope `/`
  (`ServiceWorkerRegister` / `navigator.serviceWorker.ready` without console
  errors), while local dev remains dev-safe and must not break `npm run dev`
  or tests.
- **Current-user hook:** authenticated pages sync the signed-in user id to the
  service worker (postMessage `{ type: "harbourline:set-user", userId }` or
  equivalent persisted mechanism) so cacheable responses are stored under that
  user's cache; when the user changes, stale `harbourline-user-*` caches for
  other users are deleted. On logout (`AppShell.handleLogout`), client code
  deletes all `harbourline-user-*` caches (Cache API) and clears the SW's
  current user, then calls `/api/auth/logout` and navigates to `/login`; the
  shell cache remains.
- **Network-first caching:** only authenticated `GET` requests whose pathname
  is exactly `/api/schedule`, `/api/calendar` or `/api/timesheets` are cached
  (`isCacheableApiRequest`). Strategy is network-first: successful online
  responses (`response.ok`) refresh the cache entry keyed by request URL
  (path+query); on offline/network failure the SW returns the cached response
  if present, else `503` JSON `{ "error": "Offline and no cached data
  available" }`. Mutation methods (`POST/PUT/PATCH/DELETE`), `/api/auth/*`,
  login and all other API paths are never cached or queued. Navigations remain
  network-first with cached/offline fallback (`/offline` as today).
- **Offline indicator/banner:** authenticated app shell renders
  `[data-testid="offline-banner"]` with `role="status"` visible only when
  offline (`navigator.onLine === false`, reacting to `online`/`offline`
  events), containing visible text matching `/offline/i` and
  `/read-only|online-only|connection/i`; hidden when online. Cached
  schedule/timesheet views remain visible read-only while offline (schedule
  shift blocks / timesheet entries already loaded/cached; offline SW fetches
  of cached endpoints return cached JSON).
- **Online-only writes:** every write surface (clock in/out, breaks, notes;
  employee/manager timesheet edits, resubmit, approve, reject, bulk approve,
  reopen, manual entries; payroll settings, holidays, pay runs, adjustments,
  finalise, deletes; news create/edit/delete; channel/DM creation and
  message send) blocks when offline with a visible error matching
  `/online|offline|network/i` in its existing error element with
  `role="alert"` (`clock-error`, `timesheet-error`,
  `payroll-settings-error`, `payroll-holiday-error`, `pay-run-error`,
  `news-error`, `messaging-error`) OR an equivalent visible `role="alert"`
  message; it makes no optimistic local mutation and no queued write. No
  offline mutation queue/sync exists (no localStorage/IndexedDB queue, no
  replay after reconnect/reload); DB rows remain unchanged.
- **Tests simulate offline** in the production build via Playwright
  `context.setOffline(true/false)` after `navigator.serviceWorker.ready` and
  controller activation; cache state is inspected via `caches.keys()` and
  `cache.keys()` in `page.evaluate`, and DB state via existing e2e DB helpers.
  Online refresh of a cacheable endpoint after reconnect updates the cached
  response; logout clears `harbourline-user-*` caches and a subsequent user
  never receives another user's cached data (cache miss/503/offline error, no
  prior user's content).

### Manual validation (Phase 5 acceptance)

Inherently subjective/manual checks recorded here instead of brittle
automated assertions:

- Visual taste review of `/team` (news feed + two-pane messaging desktop,
  stacked mobile Team tab) and `/home` manager/employee dashboards against
  `deputy_extract_taste/` desktop + mobile screens: typography, spacing,
  colour tokens, cards, unread badge/avatar styling, quick-link layout,
  clock card, no pure-black text/heavy shadows/pill primary CTAs.
- Install/load the production PWA in Chromium/handset browser: online load
  schedule + timesheets, go offline, verify cached read-only views +
  indicator, attempt writes and confirm visible online-only messages, reconnect
  and verify online refresh updates cache, log out/in and confirm no prior
  user's cached schedule/timesheets appear; confirm no queued writes replay.
- Full fresh `db:reset` manager + employee walkthrough: news CRUD read-only
  employee view; seeded Team channel/DM unread/filter chips/read reset;
  create DM and manager channel; non-participant denial; dashboard counts/cost
  match underlying schedule/leave/timesheet data and update after actions;
  desktop 1280px + 390px no horizontal overflow / touch sizing.
- Keyboard-only accessibility pass through login, schedule, clock, timesheets,
  payroll, messaging/news dialogs: labels, focus-visible outlines, focus
  trap/Escape/backdrop/restore, reduced-motion, non-colour status cues.

## Phase 4 tasks (completed — verified PASS at d72d051)

Phase 4 builds on verified Phase 3 (`timesheet_entries` approved/pending/
rejected states with nullable `pay_run_id` lock hook, `/payroll` placeholder
route, desktop/mobile shell, notification store, Phase 1 staff pay rates and
RBAC, `src/lib/rostering.ts` timezone helpers and business settings). All
Phase 4 work stays local on `factory/phase-4-payroll`. Money is stored,
computed and returned as integer AUD cents and durations as integer minutes;
no floating-point money is persisted. Payroll calculations are deterministic
pure functions in `src/lib/payroll.ts` (no DB/React imports) using the
business timezone from settings (`Australia/Sydney` default). PAYG and
superannuation are explicitly **estimates only** — label them in the UI and
exclude STP/ATO lodgement and bank payments. Keep Phase 1–3 tests, acceptance
contracts and timesheet approval/reopen semantics intact.

### P4-T1 Migration 004, payroll schema/seed and pure calculation engine

- **Scope:** add additive migration `004_phase4_payroll` (keep Phase 3 schema/
  tests intact):
  - `payroll_settings`: single-row config with integer units — super rate
    (basis points; default 12%), daily overtime threshold minutes (default
    480), overtime multiplier (basis points; default 1.5×), weekday/Saturday/
    Sunday/public-holiday penalty multipliers (defaults 1.0/1.25/1.5/2.5×),
    timestamps. Seed deterministic defaults; validation bounds in contract.
  - `public_holidays`: id, date (`YYYY-MM-DD`, unique), name non-empty,
    created_at/updated_at; seed deterministic Australian (NSW) public holidays;
    no random seed IDs.
  - `tax_brackets`: seeded 2025–26 resident brackets (nil to $18,200; 16% over
    $18,200; $4,288 + 30% over $45,000; $31,288 + 37% over $135,000; $51,638 +
    45% over $190,000) plus 2% Medicare levy, stored as integer cents
    thresholds/rate basis points; surfaced read-only in payroll settings/PAYG
    UI and used by the estimator.
  - `pay_runs`: id, date range start/end, status `draft|finalised`, nullable
    unique sequential `run_number` (assigned on finalise), created_by/at,
    updated_at, finalised_by/at, frozen settings/totals snapshot columns,
    period-day count; draft rows never linked to timesheets until finalise.
  - `pay_run_adjustments`: id, pay_run_id (FK), employee_id (FK users), type
    `allowance|deduction`, label non-empty, amount_cents positive integer,
    created_by/at, updated_at.
  - `payslips`: id, pay_run_id, employee_id, pay_period_start/end, run_number,
    ordinary/overtime minutes, hourly rate cents, ordinary/overtime/allowance
    earnings, deductions, gross/taxable gross, super, PAYG estimate, net (all
    integer cents), created_at; unique `(pay_run_id, employee_id)`.
  - `payslip_lines`: id, payslip_id, ordered line/date/day-type/minutes/rate/
    multiplier/amount_cents/description snapshot rows (ordinary, overtime,
    penalty/day split lines, super/PAYG/deduction reference lines as pinned in
    contract).
  - Link `timesheet_entries.pay_run_id` (already added in 003) to `pay_runs`
    for finalise locking; indexes for pay_run, employee, date range and
    finalised inclusion.
- **Pure calculation module (`src/lib/payroll.ts`):** implement AC-24/25/26
  rules exactly:
  - allocate each approved entry's payable time (duration − unpaid break)
    sequentially from its local start across local midnights into per-day
    segments in `Australia/Sydney`, DST-aware; day type priority public
    holiday > Saturday > Sunday > weekday; daily ordinary minutes =
    min(day minutes, threshold) and overtime = remainder (aggregation per
    employee/local day as pinned in the Phase 4 acceptance contract; never
    split break/segment minutes inconsistently);
  - ordinary pay = rounded(ordinaryMinutes / 60 × hourlyRate × dayMultiplier),
    overtime pay = rounded(overtimeMinutes / 60 × hourlyRate ×
    overtimeMultiplier × dayMultiplier) in cents; deterministic cent rounding
    documented/tested with no float leakage into persisted values;
  - allowances add to gross/taxable gross; deductions subtract post-tax from
    net only; superannuation = rounded(super rate × ordinary-time earnings
    excluding overtime and allowances); PAYG estimate = annualise taxable
    gross by periodDays (taxableGross × 365 / periodDays), apply seeded
    brackets + 2% Medicare levy, de-annualise by periodDays / 365, round to
    cents; net = taxableGross − PAYG estimate − deductions; totals across
    employees;
  - golden-vector unit tests for weekday, Saturday, Sunday, public holiday,
    weekday overtime, weekend overtime, overnight split, multiple entries per
    day/employee, allowances/deductions, super base exclusion, PAYG
    annualise/de-annualise, cent rounding and DST-boundary periods.
- **Acceptance criteria:** AC-24, AC-25, AC-26 (groundwork), AC-33.
- **Automated validation:** `npm test` (new golden vectors for AC-25/AC-26,
  settings/tax/holiday seed checks, migration idempotence, existing Phase 1–3
  tests); `npm run db:reset`; `npm run gate`.
- **Manual validation:** `npm run db:reset` clean on existing Phase 3 DB and
  fresh DB; no DB files tracked.
- **Dependencies or blockers:** verified Phase 3 HEAD (`60eaaf0`).
- **Rollback:** revert P4-T1 commits; migrations additive and `db:reset`
  restores baseline.

### P4-T2 Payroll settings, tax/PAYG display and public holiday management APIs + UI

- **Scope:** manager-owned payroll configuration APIs with Phase 1–3 auth/
  validation/error conventions (exact paths pinned in the Phase 4 acceptance
  contract):
  - read/update payroll settings: superannuation rate, daily overtime
    threshold hours, overtime multiplier and weekday/Saturday/Sunday/public
    holiday penalty multipliers, integer/range validation, all-or-nothing
    `400` JSON errors, manager-only mutations (`403` employees), authenticated
    reads, no floats; invalid payloads make no partial writes; audit/update
    timestamps;
  - public holidays CRUD: list (auth), manager create/edit/delete; date
    `YYYY-MM-DD` and name non-empty validation; duplicate date `409`;
    unknown `404`; employee mutations `403`; deleting/editing only affects
    future draft recalculation and never mutates finalised payslip snapshots;
  - display seeded PAYG estimator brackets, Medicare levy and a clear
    "estimate only — not statutory payroll/STP" disclaimer.
- **UI:** manager `/payroll` configuration area (tabs/sections per contract)
  with labelled settings inputs, Save action, validation/error `role="alert"`,
  public holiday list with Add/Edit/Remove dialogs/rows, seeded NSW holidays
  shown, PAYG rules/estimate-only disclaimer visible; responsive desktop
  1280px and mobile 390px with no horizontal overflow, accessible labels/
  focus/Escape/backdrop.
- **Acceptance criteria:** AC-24, AC-33, AC-35.
- **Automated validation:** `npm test` (validation, uniqueness, RBAC, no
  partial writes, finalised snapshot isolation); `npm run test:e2e` (manager
  edits settings/holidays, reload persists, employee forbidden, mobile/
  desktop no overflow); `npm run gate`.
- **Manual validation:** settings/holidays visual review desktop + 390px;
  confirm finalised payslip arithmetic unaffected by later settings/holiday
  edits.
- **Dependencies or blockers:** P4-T1.
- **Rollback:** revert P4-T2 commits; `/payroll` configuration reverts to
  placeholder while seeded settings/holidays remain inert.

### P4-T3 Pay-run draft builder, preview, adjustments and manager history UI/APIs

- **Scope:** manager-only pay-run APIs (employee callers `403`; unauthenticated
  `401`):
  - list pay runs (draft/finalised) and get pay-run detail with frozen/live
    preview; create draft for a date range (default/selected Mon–Sun local
    week), rejecting invalid/reversed/over-24h-style ranges `400`;
  - draft preview includes all **approved** timesheet entries whose local
    `work_date` falls in the range and whose `pay_run_id` is NULL (not already
    included in a finalised run), grouped per employee with per-day/penalty
    ordinary/overtime line breakdown, hourly rate, adjustments, super, PAYG
    estimate, gross, deductions, net and run totals; draft preview never
    mutates timesheets or locks entries;
  - add/edit/delete per-employee adjustment lines (allowance/deduction, label
    and positive integer amount cents, employee must have included approved
    entries or valid employee per contract; validation `400`, unknown `404`);
    recalculate preview after adjustments/settings/holiday changes;
  - delete draft only (cascades its adjustments; never touches timesheets);
    finalised runs reject edits/deletes/recalculation with `409` JSON and no
    state change; draft creation/history must not duplicate finalised runs
    and must exclude already-included timesheets when re-running a period.
  - all multi-row writes transactional; deterministic totals ordering.
- **UI:** manager `/payroll` pay-run builder/history: date range inputs,
  Create draft, grouped per-employee preview cards/tables with ordinary/
  overtime/penalty lines, hours, rate, adjustments add/remove, recalculate,
  delete draft, draft/finalised status and run number in history, empty/
  error states; variance/estimate labels clear; responsive 1280px/390px no
  overflow; accessible dialogs/labels/focus/alert.
- **Acceptance criteria:** AC-25, AC-26, AC-27, AC-33, AC-35.
- **Automated validation:** `npm test` (preview inclusion/exclusion,
  adjustments math/validation, draft-only delete, recalc, RBAC, duplicates);
  `npm run test:e2e` (create draft, preview spot-check ordinary/overtime/
  penalty/super/PAYG/net, add allowance/deduction and recalc, delete draft,
  employee denied, mobile/desktop no overflow); `npm run gate`.
- **Manual validation:** compare a seeded-week preview against manual SPEC
  formula arithmetic; desktop + 390px builder/history visual review.
- **Dependencies or blockers:** P4-T1, P4-T2.
- **Rollback:** revert P4-T3 commits; drafts/adjustments become inert and
  `/payroll` reverts to completed config/history placeholder.

### P4-T4 Finalise/immutability, timesheet locking, payslips, CSV export and notifications

- **Scope:** finalisation and employee-facing outputs (manager mutation/
  export only; own payslip only for employees):
  - `finalise` pay run atomically inside a transaction: validate draft,
    recompute/snapshot from current approved unlinked entries + settings +
    public holidays + adjustments, assign next sequential unique run number,
    freeze payslips/payslip lines/totals/settings snapshot, set
    `timesheet_entries.pay_run_id` for included entries, mark finalised,
    store finalised_by/at; idempotent against double submission/races (only
    one finalise succeeds; second `409` and never duplicates run number/
    payslips/links); any validation/conflict rolls back all-or-nothing;
  - finalised immutability: reject edit/delete/adjust/recalculate/finalise
    again `409`; re-running the same/overlapping period excludes already
    included timesheets and does not duplicate payslips; settings/holiday
    changes never alter frozen snapshots; duplicate-period protection per
    contract;
  - timesheet lock integration: approved entry linked to a finalised pay run
    cannot be reopened/edited/deleted (manager reopen returns `409` JSON; no
    state change); existing Phase 3 non-finalised reopen semantics remain;
  - payslip APIs: list/detail for own employee only, manager all; payslip
    view exposes pay period, hours, hourly rate, line/penalty breakdown,
    allowances, deductions, gross, super, PAYG estimate (labelled estimate),
    net; cross-user access `403`/`404` with no data leak; unauthenticated
    `401`; manager payslip detail for any employee; employee never sees
    another employee's data;
  - manager CSV export of a finalised pay run with stable columns: employee,
    email, period start, period end, ordinary hours, overtime hours, ordinary
    pay, overtime pay, allowances, deductions, gross, super, payg, net; exact
    2-decimal AUD values from frozen cents, proper CSV escaping, auth/role
    enforced (`403` employees for run export; unknown `404`); export headers
    and deterministic row order;
  - issuance notification per included employee on finalise (type pinned in
    contract e.g. `payslip_issued`, own-only, related pay run/payslip), visible
    in notification bell/list;
  - payslip UI for employees and managers, printing-friendly/responsive
    390px/1280px no overflow; payslip list/detail reachable from `/payroll`
    and/or account for employee per contract.
- **Acceptance criteria:** AC-26, AC-27, AC-28, AC-18 (notification),
  AC-33, AC-35.
- **Automated validation:** `npm test` (atomic finalise/double-submit,
  sequential run number, snapshot immutability, lock/ reopen `409`,
  re-run exclusion, payslip own-only RBAC, CSV value/cents formatting,
  notifications); `npm run test:e2e` (draft → finalise, locked timesheet
  reopen denied, immutability after settings edits, duplicate-period
  protection, manager/employee payslip access, CSV download contents,
  notifications, mobile/desktop no overflow); `npm run gate`.
- **Manual validation:** review a finalised payslip against manual SPEC
  arithmetic; open exported CSV and verify headers/2-decimal values; check
  payslip layout handset/desktop; confirm employee sees only own payslips.
- **Dependencies or blockers:** P4-T1–P4-T3.
- **Rollback:** revert P4-T4 commits; existing drafts remain, but no
  finalised outputs or links are created.

### P4-T5 Phase 4 authorization, offline-write, regression, docs and gate hardening

- **Scope:** consolidate/extend unit + E2E coverage for AC-24..AC-28 (desktop
  + 390px); explicit auth/RBAC/own-resource tests on every new payroll route/
  page/export; verify offline payroll/pay-run write attempts fail cleanly and
  no offline mutation queue/cache is introduced (Phase 5 adds offline read
  caching); verify all Phase 1–3 tests/contracts unchanged and green; update
  `README.md` (payroll settings/holidays, draft pay run, adjustments,
  finalise/lock, payslips, CSV, estimate-only disclaimer, demo accounts) and
  `AGENTS.md` if commands change; `git diff --check`; no secrets/generated
  DBs/`.pipeline`/taste files tracked.
- **Acceptance criteria:** AC-24, AC-25, AC-26, AC-27, AC-28 + regression
  AC-1..AC-23, AC-33, AC-34, AC-35.
- **Automated validation:** `npm run db:reset`; `npm run gate`; `npm run
  test:e2e`; `git diff --check`; `git status --short`.
- **Manual validation:** end-to-end manager + employee walkthrough from fresh
  `db:reset`: approve a timesheet week, configure payroll/holidays, create
  draft, add allowance/deduction, recalc, finalise, verify immutable/locked
  timesheet, view payslip, download CSV, employee views only own payslip and
  notification; desktop + 390px visual/taste check; no horizontal overflow.
- **Dependencies or blockers:** P4-T1–P4-T4.
- **Rollback:** revert specific task commits; final Phase 4 rollback is
  reverting all `factory/phase-4-payroll` commits locally.

## Phase 4 acceptance contract (adopted at /acceptance, 2026-12-25)

These are the exact test-harness interfaces the Phase 4 red acceptance tests in
`tests/acceptance/` and `e2e/` address. They are derived from `SPEC.md`
AC-24..AC-28 (plus AC-3/AC-18/AC-33/AC-35 and Phase 1–3 regression) and
P4-T1..P4-T5; the Implementer must wire the app to them without changing product
scope. All dates are local `Australia/Sydney` calendar dates `YYYY-MM-DD`; API
timestamps are UTC ISO-8601 strings (`...Z`). Money is stored, computed and
returned as integer AUD cents; durations/thresholds are integer minutes; rates
and multipliers are stored as integer basis points (`10000` bps = `1.0`). All
API errors use the Phase 1 consistent `{ "error": string }` JSON shape with
`400/401/403/404/409` and never leak stacks/hashes/tokens/passwords. Unknown
fields in mutation bodies are rejected `400` (consistent with
`rejectUnknownKeys`); malformed JSON `400`; malformed path ids `400`; unknown
numeric path ids `404`. PAYG and superannuation are **estimates only** and the
UI/API must label them as such.

### Schema (migration `004_phase4_payroll`)

`npm run db:reset` on an empty or existing Phase 1/2/3 DB must apply
`004_phase4_payroll` (row in `migrations`) additively without breaking the
Phase 1–3 tables/seed/tests, and repeated `db:reset` must stay deterministic.
New tables/columns (snake_case; extra columns/indexes allowed; required columns
and seeded values below are pinned):

- `payroll_settings`: single-row config (`id INTEGER PRIMARY KEY CHECK (id = 1)`)
  columns `id, super_rate_bps, overtime_threshold_minutes, overtime_multiplier_bps,
  weekday_multiplier_bps, saturday_multiplier_bps, sunday_multiplier_bps,
  public_holiday_multiplier_bps, medicare_levy_bps, updated_at`. Seeded row
  (`id = 1`): `super_rate_bps = 1200`, `overtime_threshold_minutes = 480`,
  `overtime_multiplier_bps = 15000`, `weekday_multiplier_bps = 10000`,
  `saturday_multiplier_bps = 12500`, `sunday_multiplier_bps = 15000`,
  `public_holiday_multiplier_bps = 25000`, `medicare_levy_bps = 200`.
- `public_holidays`: `id, date` (`YYYY-MM-DD`, UNIQUE), `name` (non-empty),
  `created_at, updated_at`. Seed deterministic Australian (NSW) public holidays
  for 2026 at minimum, with no random IDs: `2026-01-01` New Year's Day,
  `2026-01-26` Australia Day, `2026-04-03` Good Friday, `2026-04-04` Easter
  Saturday, `2026-04-05` Easter Sunday, `2026-04-06` Easter Monday, `2026-04-25`
  Anzac Day, `2026-06-08` King's Birthday, `2026-10-05` Labour Day,
  `2026-12-25` Christmas Day, `2026-12-26` Boxing Day. Additional years/rows are
  allowed.
- `tax_brackets`: `id, tax_year, lower_bound_cents, upper_bound_cents` (nullable
  for top bracket), `base_tax_cents, rate_bps, created_at, updated_at`. Seed
  deterministic `tax_year = '2025-26'` resident brackets (5 rows):
  `(0, 1820000, 0, 0)`, `(1820000, 4500000, 0, 1600)`,
  `(4500000, 13500000, 428800, 3000)`, `(13500000, 19000000, 3128800, 3700)`,
  `(19000000, NULL, 5163800, 4500)`. Medicare levy is `2%` /
  `medicare_levy_bps = 200` seeded on `payroll_settings`.
- `pay_runs`: `id, period_start, period_end, status` (`draft|finalised`,
  default `'draft'`), nullable UNIQUE `run_number`, `period_days`,
  `created_by, created_at, updated_at, finalised_by` (nullable), `finalised_at`
  (nullable), `settings_snapshot` (nullable TEXT JSON), `totals_snapshot`
  (nullable TEXT JSON). Draft rows have `run_number/finalised_by/finalised_at/
  *_snapshot = NULL`.
- `pay_run_adjustments`: `id, pay_run_id` (FK `pay_runs` ON DELETE CASCADE),
  `employee_id` (FK `users`), `type` (`allowance|deduction`), `label` (non-empty),
  `amount_cents` (positive integer CHECK > 0), `created_by, created_at,
  updated_at`.
- `payslips`: `id, pay_run_id, employee_id, pay_period_start, pay_period_end,
  run_number, ordinary_minutes, overtime_minutes, hourly_rate_cents,
  ordinary_pay_cents, overtime_pay_cents, allowances_cents, deductions_cents,
  gross_cents, taxable_gross_cents, super_cents, payg_cents, net_cents,
  created_at`; UNIQUE `(pay_run_id, employee_id)`.
- `payslip_lines`: `id, payslip_id` (FK `payslips` ON DELETE CASCADE),
  `line_order, line_type` (`ordinary|overtime|allowance|deduction|super|payg`),
  nullable `work_date, day_type, minutes, hourly_rate_cents,
  day_multiplier_bps, overtime_multiplier_bps`, `amount_cents` (integer),
  `description` (non-empty). Frozen snapshot rows for each payslip.
- `timesheet_entries.pay_run_id` (already added in `003_phase3_timesheets`)
  remains nullable and is the lock link to `pay_runs`; do **not** add an
  enforcing FK/table rebuild that breaks existing Phase 2 minimal inserts or
  Phase 3 acceptance fixtures that directly seed arbitrary `pay_run_id` values.
  Indexes for `timesheet_entries(pay_run_id)`, `pay_runs(status, period_start,
  period_end)` and `payslips(employee_id)` are expected.
- `db:reset` on an existing Phase 3 DB and on a fresh DB must succeed; no DB
  files are tracked.

### Pure calculation module (`src/lib/payroll.ts`, P4-T1)

`src/lib/payroll.ts` must exist and export these pure functions/values (no DB/
React imports; may import pure helpers from `./rostering`), exercised by
`tests/acceptance/ac-24-to-28-domain.test.mjs`:

- **Constants** —
  `DEFAULT_PAYROLL_SETTINGS` = `{ superRateBps: 1200, overtimeThresholdMinutes:
  480, overtimeMultiplierBps: 15000, weekdayMultiplierBps: 10000,
  saturdayMultiplierBps: 12500, sundayMultiplierBps: 15000,
  publicHolidayMultiplierBps: 25000, medicareLevyBps: 200 }`.
  `DEFAULT_TAX_BRACKETS` = five entries with `{ taxYear: "2025-26",
  lowerBoundCents, upperBoundCents, baseTaxCents, rateBps }` matching the seeded
  rows `(0,1820000,0,0)`, `(1820000,4500000,0,1600)`,
  `(4500000,13500000,428800,3000)`, `(13500000,19000000,3128800,3700)`,
  `(19000000,null,5163800,4500)`.
- **Rounding** — `roundHalfUpRatio(numerator: number, denominator: number):
  number` for non-negative integers: returns `floor((2 * numerator + denominator)
  / (2 * denominator))` (exact half-up on rational values; no floating point
  persistence). All money component rounding uses this rule.
- **Period days** — `getPeriodDays(startDate: string, endDate: string): number`
  returns inclusive calendar days (`end - start + 1` in UTC date arithmetic), or
  `0` when `endDate < startDate`; DST-independent.
- **Day type** — `classifyDayType(date: string, publicHolidays: string[] = []):
  "public_holiday" | "saturday" | "sunday" | "weekday"` with priority configured
  public holiday date > Saturday > Sunday > weekday. Weekday is derived from the
  calendar date (not UTC instant) in `Australia/Sydney`.
- **Segment allocation** — `allocateEntrySegments({ startedAt, endedAt,
  breakMinutes = 0, timezone = "Australia/Sydney", publicHolidays = [] }):
  Array<{ workDate: string, dayType, minutes: number }>`. Computes
  `payableMinutes = floor((endedAt - startedAt) / 60000) - breakMinutes`; when
  `payableMinutes <= 0` returns `[]`. Break is deducted before allocation and
  payable time is allocated sequentially forward from `startedAt` across local
  midnight boundaries in `timezone` (DST-aware real elapsed minutes, so a shift
  spanning a DST transition uses actual elapsed time; the local day length may
  be 23/25 hours). Only segments with `minutes > 0` are returned, ordered
  chronologically, adjacent segments on the same local date merged; `dayType`
  via `classifyDayType(workDate, publicHolidays)`.
- **PAYG estimate** — `calculatePaygEstimate({ taxableGrossCents, periodDays,
  taxBrackets = DEFAULT_TAX_BRACKETS, medicareLevyBps = 200 })` returns
  `{ annualisedTaxableCents, annualTaxCents, medicareLevyCents,
  annualPaygCents, paygCents }` (all integer cents). Exact rational arithmetic:
  annualised taxable = `taxableGrossCents × 365 / periodDays`; select the
  highest bracket whose `lowerBoundCents <= annualisedTaxable`; annual tax =
  `baseTaxCents + rateBps/10000 × max(0, annualisedTaxable - lowerBoundCents)`;
  Medicare levy = `medicareLevyBps/10000 × annualisedTaxable`; annual PAYG =
  annual tax + Medicare levy; de-annualise `× periodDays / 365` and round
  half-up to cents for `paygCents`. Returned display fields:
  `annualisedTaxableCents` = rounded annualised taxable;
  `annualTaxCents`/`medicareLevyCents` = half-up rounded components;
  `annualPaygCents = annualTaxCents + medicareLevyCents`. Only the final
  `paygCents` rounding is used for payroll math.
- **Payslip calculation** — `calculatePayslip({ hourlyRateCents, periodStart,
  periodEnd, entries, adjustments = [], settings = {}, publicHolidays = [],
  taxBrackets = DEFAULT_TAX_BRACKETS, timezone = "Australia/Sydney" })` where
  `entries` is `Array<{ id?: number, startedAt, endedAt, breakMinutes?: number
  }>`, `adjustments` is `Array<{ type: "allowance"|"deduction", label,
  amountCents: number }>`, and `settings` is a partial `PayrollSettings` merged
  over `DEFAULT_PAYROLL_SETTINGS`. Returns `{ periodStart, periodEnd, periodDays,
  hourlyRateCents, ordinaryMinutes, overtimeMinutes, ordinaryPayCents,
  overtimePayCents, allowancesCents, deductionsCents, grossCents,
  taxableGrossCents, superCents, paygCents, netCents, days }` where `days` is
  `Array<{ workDate, dayType, minutes, ordinaryMinutes, overtimeMinutes,
  ordinaryPayCents, overtimePayCents }>` sorted by `workDate` ascending.
  Exact rules:
  - allocate every entry with `allocateEntrySegments` (same settings/timezone/
    publicHolidays) and **aggregate minutes per local `workDate` across all
    entries for the employee** before splitting ordinary/overtime;
  - per local day: `ordinaryMinutes = min(dayMinutes, overtimeThresholdMinutes)`,
    `overtimeMinutes = dayMinutes - ordinaryMinutes`;
  - per local day: `ordinaryPayCents = roundHalfUpRatio(ordinaryMinutes ×
    hourlyRateCents × dayMultiplierBps, 60 × 10000)` and `overtimePayCents =
    roundHalfUpRatio(overtimeMinutes × hourlyRateCents × overtimeMultiplierBps ×
    dayMultiplierBps, 60 × 10000 × 10000)`; day multiplier selected by day type
    (weekday/Saturday/Sunday/public holiday); totals sum the rounded per-day
    components;
  - `allowancesCents` = sum of allowance adjustment `amountCents`;
    `deductionsCents` = sum of deduction adjustment `amountCents`;
  - `grossCents = ordinaryPayCents + overtimePayCents + allowancesCents`;
    `taxableGrossCents = grossCents` (allowances are taxable);
  - `superCents = roundHalfUpRatio(superRateBps × ordinaryPayCents, 10000)`
    (ordinary-time earnings only; excludes overtime and allowances);
  - `paygCents = calculatePaygEstimate({ taxableGrossCents, periodDays:
    getPeriodDays(periodStart, periodEnd), taxBrackets, medicareLevyBps:
    settings.medicareLevyBps }).paygCents`;
  - `netCents = taxableGrossCents - paygCents - deductionsCents` (deductions
    post-tax; do not reduce taxable gross, PAYG or super).
- **Golden vectors pinned** (all default settings except where noted at
  `Australia/Sydney`, `hourlyRateCents = 3000`): weekday 8h `09:00–17:00` →
  ordinary 480m / `24000` ordinary / `0` overtime / super `2880`; weekday 9h
  `09:00–18:00` → `24000` + `4500` overtime / super `2880`; Saturday 8h →
  `30000`; Sunday 8h → `36000`; public holiday 8h → `60000`; Saturday 10h →
  `30000` ordinary + `11250` overtime; Friday 2028-03-10 22:00 → Saturday
  2028-03-11 06:00 → `120` weekday minutes (`6000`) + `360` Saturday minutes
  (`22500`), total ordinary `28500`; 2026-04-04 22:00 → 2026-04-05 06:00 (DST end) = 540 real payable
  minutes split `120` Saturday + `420` Sunday; 2026-10-03 22:00 → 2026-10-04
  06:00 (DST start) = 420 real payable minutes split `120` Saturday + `300`
  Sunday; two weekday entries of 4h and 5h on the same date aggregate to
  480m ordinary (`24000`) + 60m overtime (`4500`). Cent rounding:
  `hourlyRateCents = 3001`, weekday 30m → ordinary `1501`; weekday 9h →
  ordinary `24008` + overtime `4502`; custom `superRateBps = 1250`,
  `hourlyRateCents = 100`, weekday 60m → ordinary `100`, super `13`.
  PAYG (periodDays 365): taxable `1820000` → `36400`; `4500000` → `518800`;
  `13500000` → `3398800`; `19000000` → `5543800`; `20000000` → `6013800`;
  periodDays 7 taxable `70000` → `7015`; periodDays 7 taxable `50000` →
  `3415`; periodDays 14 taxable `300000` → `60666`.

### HTTP/API contract

All endpoints require the Phase 1 session cookie (`harbourline_session`);
unauthenticated calls return `401` JSON. Authenticated **reads** of payroll
settings and public holidays are allowed for any signed-in user; manager-only
mutations return `403` to employees without changing data. All `/api/payroll/
pay-runs*` endpoints (including export) are manager-only (`403` employees).
Payslips are readable by their owning employee and by managers, with strict
own-only filtering. Payroll pages (`/payroll`, `/payroll/payslips/[id]`) are
server-protected (`/login` redirect when unauthenticated). Errors use
`{ error: string }` and make no partial writes.

**PayrollSettings JSON** (API camelCase):
`{ superRateBps, overtimeThresholdMinutes, overtimeMultiplierBps,
weekdayMultiplierBps, saturdayMultiplierBps, sundayMultiplierBps,
publicHolidayMultiplierBps, updatedAt }`.

**TaxRules JSON**: `{ taxYear: "2025-26", medicareLevyBps: 200, brackets:
[{ lowerBoundCents, upperBoundCents, baseTaxCents, rateBps }], disclaimer }`
where `disclaimer` is `"PAYG withholding estimate only — not ATO-certified."`
(brackets ordered by `lowerBoundCents ASC`).

**Holiday JSON**: `{ id, date, name, createdAt, updatedAt }`.

- `GET /api/payroll/settings` (auth) → `200 { settings: PayrollSettings, taxRules:
  TaxRules }`.
- `PATCH /api/payroll/settings` (manager only) body any non-empty subset of
  `{ superRateBps, overtimeThresholdMinutes, overtimeMultiplierBps,
  weekdayMultiplierBps, saturdayMultiplierBps, sundayMultiplierBps,
  publicHolidayMultiplierBps }` (all integer numbers; unknown keys including
  read-only `medicareLevyBps` → `400`; empty body → `400`). Ranges:
  `superRateBps` `0..10000`; `overtimeThresholdMinutes` `1..1440`;
  `overtimeMultiplierBps` `10000..40000`; all four day multipliers
  `10000..50000` (all inclusive). Any invalid field → `400` all-or-nothing with
  no partial update; success updates `updated_at` and returns
  `200 { settings }`.
- `GET /api/payroll/holidays` (auth) → `200 { holidays: Holiday[] }` sorted
  `date ASC, id ASC`.
- `POST /api/payroll/holidays` (manager only) body `{ date, name }` (unknown
  keys `400`; valid `YYYY-MM-DD` date; trimmed non-empty name max 120; duplicate
  date → `409`) → `201 { holiday }`.
- `PATCH /api/payroll/holidays/[id]` (manager only) body non-empty subset of
  `{ date?, name? }`; validates; unknown id `404`; duplicate date `409` →
  `200 { holiday }`.
- `DELETE /api/payroll/holidays/[id]` (manager only) → `200 { deleted: true, id }`;
  unknown `404`.

**PayRun JSON** (detail/list): `{ id, periodStart, periodEnd, status
("draft"|"finalised"), runNumber (number|null), periodDays, createdBy,
createdByName, createdAt, updatedAt, finalisedBy (number|null), finalisedByName
(string|null), finalisedAt (ISO|null), totals, employees }`. `totals` = `{
employeeCount, ordinaryMinutes, overtimeMinutes, ordinaryPayCents,
overtimePayCents, allowancesCents, deductionsCents, grossCents,
taxableGrossCents, superCents, paygCents, netCents }` (sums across included
employees; empty = zeros). `employees` (included employees sorted `employeeId
ASC`) each: `{ employeeId, employeeName, email, hourlyRateCents,
ordinaryMinutes, overtimeMinutes, ordinaryPayCents, overtimePayCents,
allowancesCents, deductionsCents, grossCents, taxableGrossCents, superCents,
paygCents, netCents, days: [{ workDate, dayType, minutes, ordinaryMinutes,
overtimeMinutes, ordinaryPayCents, overtimePayCents }], adjustments: [{ id,
employeeId, type, label, amountCents }], timesheetEntryIds: number[],
payslipId: number|null }`. For drafts, `payslipId` is `null` and the preview is
computed live (GET never mutates DB rows). For finalised runs, `employees`,
`totals`, `days`, `adjustments`, `payslipId` come from frozen snapshots and
never change when settings/holidays change. List summaries:
`GET` returns `{ payRuns: Array<{ id, periodStart, periodEnd, status, runNumber,
periodDays, createdBy, createdByName, createdAt, updatedAt, finalisedAt,
totals }> }` sorted `createdAt DESC, id DESC`.

- `GET /api/payroll/pay-runs` (manager) → `200 { payRuns }`.
- `POST /api/payroll/pay-runs` (manager) body `{ periodStart, periodEnd }`
  (valid `YYYY-MM-DD`, `periodEnd >= periodStart`, inclusive range <= 366 days;
  else `400`; unknown keys `400`) → `201 { payRun }` draft with `runNumber: null`
  and live preview. Preview includes **only** `approved` `timesheet_entries`
  whose `work_date` is within `[periodStart, periodEnd]` inclusive, whose
  `pay_run_id IS NULL`, and whose employee is active; grouped per employee.
  Pending/rejected/out-of-range/already-included entries are excluded. Draft
  preview/creation never modifies `timesheet_entries` (no `pay_run_id` set, no
  status change) and creates no payslips/notifications.
- `GET /api/payroll/pay-runs/[id]` (manager) → `200 { payRun }`; unknown `404`.
- `DELETE /api/payroll/pay-runs/[id]` (manager) draft only → `200 { deleted:
  true, id }`, cascades its adjustments/payslip rows (drafts have none), never
  touches `timesheet_entries`; finalised → `409` error matching `/finalis|
  immutable|locked/i` with no state change; unknown `404`.
- `POST /api/payroll/pay-runs/[id]/recalculate` (manager) body `{}` (unknown keys
  `400`) draft only → `200 { payRun }` refreshed live preview; finalised `409`
  with no state change; unknown `404`.
- Adjustments (all manager-only, draft only; finalised → `409` with no state
  change; unknown run/adjustment → `404`; validations `400` no partial write):
  - `POST /api/payroll/pay-runs/[id]/adjustments` body `{ employeeId, type
    ("allowance"|"deduction"), label, amountCents }` (`employeeId` active user
    with profile else `400`; trimmed non-empty label max 120; positive integer
    `amountCents >= 1`; unknown keys `400`) → `201 { adjustment }` where
    adjustment = `{ id, payRunId, employeeId, type, label, amountCents,
    createdAt, updatedAt }`.
  - `PATCH /api/payroll/pay-runs/[id]/adjustments/[adjustmentId]` body non-empty
    subset of `{ type?, label?, amountCents? }`; adjustment must belong to run
    (else `404`) → `200 { adjustment }`.
  - `DELETE /api/payroll/pay-runs/[id]/adjustments/[adjustmentId]` → `200
    { deleted: true, id }`.
  - Adjustments add to `grossCents`/`taxableGrossCents` (allowance) or subtract
    post-tax from `netCents` only (deduction, no effect on taxable gross, PAYG
    or super). Employees with an adjustment but no included timesheets may
    appear with zero minutes if applicable; adjustment rows are included in
    preview and snapshot.
- `POST /api/payroll/pay-runs/[id]/finalise` (manager) body `{}` (unknown keys
  `400`) — atomic single transaction:
  - unknown run `404`; already finalised `409` error matching `/finalis|
    immutable/i`; draft with no included employees/entries → `409` error
    matching `/no .*entries|no employee|empty/i` and changes nothing;
  - recompute preview from current approved unlinked timesheets + current
    settings + public holidays + adjustments; assign `runNumber = (max existing
    finalised run_number or 0) + 1` (first finalised run = `1`; never reused);
  - insert one immutable `payslips` row per included employee (with frozen
    values and `run_number`) plus ordered `payslip_lines` snapshot rows
    (`ordinary`/`overtime` per day lines; `allowance`/`deduction` adjustment
    lines; `super` and `payg` reference lines; `line_order` ascending; non-empty
    descriptions; integer cents);
  - update pay run `status='finalised'`, `run_number`, `finalised_by`,
    `finalised_at`, `settings_snapshot` (JSON of settings + tax rules +
    public holidays used), `totals_snapshot` (JSON totals);
  - set `timesheet_entries.pay_run_id = run.id` for included entries only;
  - create one notification per included employee: `type: "payslip_issued"`,
    title `"Payslip issued"`, non-empty body including the pay period
    (`periodStart` and `periodEnd`), `entityType: "payslip"`,
    `entityId: payslip.id`, `readAt: null` (own-only via existing notification
    endpoints);
  - any error rolls back everything (no run number consumed, no payslips/lines/
    links/notifications, run remains draft). Double submission/idempotency:
    only one finalise succeeds; a second call returns `409` and creates no
    duplicate run number, payslip, link or notification → `200 { payRun }`
    (finalised detail with `employees[].payslipId` set).
- Re-running a same/overlapping period after finalisation is allowed: the new
  draft excludes entries already linked to any finalised run and does not
  duplicate payslips; finalising it assigns the next sequential run number and
  leaves prior finalised runs/payslips unchanged.

**Payslip JSON** (detail): `{ id, payRunId, runNumber, employeeId, employeeName,
email, payPeriodStart, payPeriodEnd, periodDays, hourlyRateCents,
ordinaryMinutes, overtimeMinutes, ordinaryPayCents, overtimePayCents,
allowancesCents, deductionsCents, grossCents, taxableGrossCents, superCents,
paygCents, netCents, days, lines, adjustments, createdAt }` where `days` is the
per-day breakdown above, `lines` = `[{ id?, lineOrder, lineType, description,
workDate (string|null), dayType (string|null), minutes (number|null),
hourlyRateCents (number|null), dayMultiplierBps (number|null),
overtimeMultiplierBps (number|null), amountCents }]` ordered `lineOrder ASC`,
`adjustments` = `[{ type, label, amountCents }]`. PayslipSummary (list item) =
`{ id, payRunId, runNumber, employeeId, employeeName, payPeriodStart,
payPeriodEnd, ordinaryMinutes, overtimeMinutes, grossCents, superCents,
paygCents, deductionsCents, netCents, createdAt }`.

- `GET /api/payroll/payslips` (auth): employees get only their own issued
  payslips; manager gets all; optional `employeeId` query filter allowed for
  manager (invalid → `400`), employee naming another employee → `403`. Returns
  `200 { payslips: PayslipSummary[] }` sorted `payPeriodStart DESC, id DESC`;
  draft pay runs never appear.
- `GET /api/payroll/payslips/[id]` (auth): owning employee or manager → `200
  { payslip }`; another employee's payslip → `403`; unknown → `404`; no data
  leaked in errors.
- `GET /api/payroll/pay-runs/[id]/export.csv` (manager only): finalised run →
  `200` with `Content-Type: text/csv; charset=utf-8` and
  `Content-Disposition: attachment; filename="pay-run-<runNumber>.csv"`; draft
  run → `409` matching `/finalis|draft/i`; unknown `404`; employee `403`;
  unauth `401`. Exact header row (comma-separated, stable order):
  `employee,email,period_start,period_end,ordinary_hours,overtime_hours,ordinary_pay,overtime_pay,allowances,deductions,gross,super,payg,net`.
  One row per payslip sorted `employee_id ASC, payslip.id ASC`; `employee` is
  full name (`First Last`); `email`; period dates; hours = minutes/60 formatted
  with exactly 2 decimals (`7.50`, `8.00`); all money columns are frozen cents
  ÷ 100 formatted exactly 2 decimals with no currency symbol or thousands
  separators (`240.00`, `600.00`); proper CSV escaping for commas/quotes; `\n`
  or `\r\n` line endings accepted, trailing newline; values reflect frozen
  finalised snapshot even after later settings/holiday edits.

**Notifications:** `payslip_issued` only for included employees on successful
finalise, delivered newest-first by existing `GET /api/notifications` with
`entityType: "payslip"` and `entityId: payslip.id`; other users never see it;
failed/duplicate finalise creates none. Existing notification bell/popover and
mobile notifications list render it generically.

### State, locking and snapshot rules

- Draft pay runs are live previews; GET detail/recalculate/adjustment changes
  never mutate or lock `timesheet_entries`; draft delete cascades its own
  adjustments only.
- Finalised pay runs are immutable: delete/recalculate/adjustment create/edit/
  delete/finalise-again all return `409` JSON with no state change; no API
  mutates pay-run header/period/run number/payslips after finalise.
- Finalise is atomic/idempotent: one transaction writes run status/run number/
  snapshots, payslips, payslip lines, timesheet `pay_run_id` links, and
  notifications; any failure rolls back all. Only one concurrent/subsequent
  finalise succeeds; second `409`; run numbers strictly sequential and unique.
- Timesheet lock integration: approved entries linked by a finalised pay run
  (`pay_run_id IS NOT NULL`) cannot be reopened or edited: Phase 3
  `POST /api/timesheets/[id]/reopen` and `PATCH /api/timesheets/[id]` return
  `409` matching `/pay run|locked|finalis/i` with no state change. Approved
  entries not linked retain existing Phase 3 reopen semantics.
- Finalised settings/holiday snapshots are frozen: editing payroll settings or
  adding/editing/deleting public holidays after finalise never alters finalised
  pay-run detail, payslips, CSV export, or existing payslip lines; changes
  affect only draft previews/recalculations/future runs.
- Duplicate/re-run protection: included entries are excluded from later drafts
  via `pay_run_id`; re-running/finalising overlapping periods never duplicates
  payslips/notifications for already-included entries.
- Deactivated users are excluded from new draft preview inclusion/finalise; own
  payslip history remains readable by manager.

### UI, responsive and accessibility contract (AC-24..AC-28, AC-35)

All authenticated pages keep the Phase 1 shell (`h1`, nav, focus-visible,
Escape/backdrop dialogs with focus restore via existing accessible patterns,
`role="alert"` errors, touch targets >= 40px on mobile primary controls, no
horizontal overflow at 1280px/390px). `/payroll` is server-protected and
role-aware; employees never see manager config/builder controls.

**Manager `/payroll` (desktop 1280px + mobile 390px):** `h1` includes `Payroll`;
container `[data-testid="payroll-manager"]` visible. Sections:
- **Settings** `[data-testid="payroll-settings"]` with labelled inputs
  `Superannuation rate (%)` (default displays `12`), `Daily overtime threshold
  (hours)` (default `8`), `Overtime multiplier` (`1.5`), `Weekday multiplier`
  (`1`), `Saturday multiplier` (`1.25`), `Sunday multiplier` (`1.5`), `Public
  holiday multiplier` (`2.5`), button `Save payroll settings`, and error
  `[data-testid="payroll-settings-error"]` with `role="alert"` (rendered only
  when an error exists). UI converts percent to `bps` (×100), hours to minutes
  (×60 rounded to integer minutes), multipliers to bps (×10000) using safe
  decimal parsing (2 decimal places accepted) and validates the same bounds as
  the API; invalid input shows an alert with no API mutation. Save persists via
  `PATCH /api/payroll/settings` and reload retains values.
- **PAYG rules/disclaimer** `[data-testid="payg-rules"]` visible showing
  `2025-26` resident brackets (`$18,200`/`16%`, `$45,000`/`30%`,
  `$135,000`/`37%`, `$190,000`/`45%`), `2% Medicare levy`, and
  `[data-testid="payg-disclaimer"]` with visible text matching `/estimate
  only/i` and `/not ATO/i`.
- **Public holidays** `[data-testid="public-holidays"]`: list rows
  `[data-testid="holiday-row"][data-holiday-id][data-holiday-date]` showing
  date and name (seeded 2026 NSW holidays visible; newest/date order stable);
  button `Add public holiday`; row buttons `Edit` and `Remove`; error
  `[data-testid="payroll-holiday-error"]` `role="alert"`. `Add public holiday`
  opens `role="dialog"` accessible name `Add public holiday` with labelled
  inputs `Date` (`type="date"`) and `Name`, buttons `Save holiday`, `Cancel`;
  blank name/invalid date/duplicate date shows `role="alert"` inside the
  dialog, keeps it open and writes nothing; valid save closes, persists via
  API, refreshes rows. `Edit` opens `role="dialog"` accessible name `Edit public
  holiday` prefilled with `Date`/`Name`, `Save holiday`/`Cancel`. `Remove`
  deletes directly (no confirmation dialog) via API and removes the row. Escape
  closes dialogs and restores focus to the trigger; dialogs fit inside 390px.
- **Pay-run builder/history** `[data-testid="pay-run-builder"]` with labelled
  date inputs `Period start` and `Period end` (`type="date"`), button `Create
  draft`; error `[data-testid="pay-run-error"]` `role="alert"`.
  `[data-testid="pay-run-history"]` lists rows
  `[data-testid="pay-run-row"][data-pay-run-id][data-status]` newest first with
  period text, status text (`Draft`/`Finalised`), `Run #<n>` when finalised,
  button `View` opening the detail, and for drafts button `Delete draft`; empty
  state `[data-testid="pay-run-empty"]` when no runs. Creating a draft calls
  `POST /api/payroll/pay-runs` and shows live detail
  `[data-testid="pay-run-detail"][data-pay-run-id][data-status="draft"]` (also
  shown after `View`). Invalid/reversed range shows `role="alert"` in
  `[data-testid="pay-run-error"]` and keeps the form usable.
- **Draft detail** includes period text, employee cards
  `[data-testid="pay-run-employee"][data-employee-id]` (sorted employeeId ASC)
  with employee name, days rows `[data-testid="pay-line"][data-work-date]
  [data-day-type]`, adjustments rows `[data-testid="adjustment-row"]
  [data-adjustment-id][data-type]` showing label and `$X.XX` with `Edit` and
  `Remove` buttons; buttons `Add adjustment`, `Recalculate`, `Delete draft`,
  `Finalise pay run`. Totals elements `[data-testid="pay-run-total"]
  [data-total="ordinaryPay|overtimePay|allowances|deductions|gross|super|payg|net"]`
  and per-employee totals `[data-testid="employee-total"]
  [data-total="gross|super|payg|deductions|net"]` each expose `data-cents="<int>"`
  and visible `$X.XX`; hours `[data-testid="employee-hours"]
  [data-hours-kind="ordinary|overtime"]` visible (`X.XX h`). Empty preview
  `[data-testid="pay-run-empty-preview"]` matching `/no approved|no timesheet|
  no entries/i`. `Add adjustment` opens `role="dialog"` accessible name `Add
  adjustment` with labelled select `Employee` (included employees by full
  name), select `Type` (options `Allowance` value `allowance`, `Deduction`
  value `deduction`), input `Label`, input `Amount (AUD)` (decimal parsed to
  cents, e.g. `50.00` → `5000`), buttons `Save adjustment`, `Cancel`; validation
  errors show `role="alert"` inside dialog keeping it open with no write.
  `Edit` on an adjustment opens `role="dialog"` accessible name `Edit
  adjustment` prefilled with `Save adjustment`/`Cancel`; `Remove` deletes
  directly. Successful add/edit/remove/`Recalculate` refreshes the detail
  (call `POST .../recalculate` or refetch detail) showing updated adjusted
  values; `Delete draft` deletes directly and clears the detail (or shows
  empty); `Finalise pay run` acts directly (no confirmation dialog), calls
  finalise and shows finalised detail. All actions surface API errors in
  `[data-testid="pay-run-error"]` `role="alert"` without optimistic state.
- **Finalised detail** `[data-testid="pay-run-detail"][data-status="finalised"]`
  shows `Run #<n>` (`[data-testid="pay-run-run-number"]`), finalised status
  text, frozen totals/employees/days/adjustments; hides or disables
  `Add adjustment`/`Edit`/`Remove`/`Recalculate`/`Delete draft`/`Finalise pay
  run`; each employee card exposes link/button `View payslip` (`href=
  "/payroll/payslips/<payslipId>"`, `[data-testid="view-payslip-link"]`) and the
  detail exposes link `Export CSV` (`href="/api/payroll/pay-runs/<id>/export.csv"`,
  `[data-testid="export-csv"]`, clicking downloads the CSV).

**Employee `/payroll`:** `h1` includes `Payroll`; container
`[data-testid="payroll-employee"]` visible; no `[data-testid="payroll-manager"]`
or manager mutation controls; list `[data-testid="payslip-list"]` with rows
`[data-testid="payslip-row"][data-payslip-id]` showing pay period and money,
link `View payslip` to `/payroll/payslips/<id>`; empty state
`[data-testid="payslip-empty"]`. Employees never see another employee's
payslip row.

**Payslip detail page `/payroll/payslips/[id]` (employee own + manager any):**
server-protected; unauthenticated redirects `/login`; employee requesting
another employee's or unknown payslip returns HTTP `404` (not-found) without
data leak; manager can open any. Container `[data-testid="payslip-detail"][data-payslip-id]`
shows `[data-testid="payslip-period"]` (period start/end),
`[data-testid="payslip-run-number"]` (`Run #<n>`), `[data-testid="payslip-employee"]`
name, hours `[data-testid="payslip-hours"][data-hours-kind="ordinary|overtime"]`
visible, rate `[data-testid="payslip-rate"]`, line breakdown rows
`[data-testid="payslip-line"][data-line-type][data-day-type]`, adjustments rows
`[data-testid="payslip-adjustment"][data-type]`, and money elements
`[data-testid="payslip-amount"][data-field="ordinaryPay|overtimePay|allowances|
deductions|gross|super|payg|net"]` with `data-cents="<int>"` and visible
`$X.XX` (gross, super, PAYG estimate, deductions and net shown separately),
plus `[data-testid="payslip-payg-disclaimer"]` text matching `/estimate only/i`
and `/not ATO/i`. Printing-friendly/responsive at 1280px and 390px with no
horizontal overflow; primary links/buttons >= 40px tall on mobile.

**Manager payslip access:** manager can open `/payroll/payslips/<id>` for any
employee (same `[data-testid="payslip-detail"]` content, including employee
name), and sees `View payslip`/`Export CSV` on finalised pay-run detail. CSV
download link responds with attachment CSV (see API contract). `payslip_issued`
notifications appear in the existing desktop bell popover and mobile
notifications list.

### Manual validation (Phase 4 acceptance)

Inherently subjective/manual checks recorded here instead of brittle automated
assertions:

- Visual taste review of `/payroll` manager config/holiday/pay-run builder/
  history/detail and employee payslip list/detail at desktop 1280px and mobile
  390px against `deputy_extract_taste/`: typography, spacing, colour tokens,
  cards/tables, no pure-black text/heavy shadows/pill primary CTAs, touch
  sizing, readable payslip layout/print view.
- Manual arithmetic review of a seeded/finalised week's payslip against
  `SPEC.md` formulas (ordinary/overtime/penalty rounding, super base, PAYG
  annualise/de-annualise + Medicare, post-tax deductions, net).
- Open an exported CSV in a spreadsheet and confirm headers, row order,
  exact 2-decimal values and frozen totals against the payslip.
- Full fresh `db:reset` manager + employee walkthrough: approve timesheets,
  configure payroll/holidays, create draft, add allowance/deduction, recalc,
  finalise, verify locked timesheet reopen denied, immutability after settings/
  holiday edits, duplicate-period exclusion, payslip view/download, CSV
  export, employee sees only own payslips and `payslip_issued` notification;
  desktop + 390px visual check; no horizontal overflow.
- Confirm finalised snapshot arithmetic remains unchanged after later settings/
  holiday edits and that PAYG/super estimate-only disclaimers are clear and
  visible.

## Phase 3 tasks (completed — verified PASS at 60eaaf0)

Phase 3 builds on verified Phase 2 (`src/lib/rostering.ts` time helpers,
`schedule-store.ts` published shifts, Phase 1/2 auth guards, notification
store, `src/components/Modal.tsx`, `AppShell.tsx`, `/home` and `/timesheets`
placeholders, `timesheet_entries` minimal hook from migration
`002_phase2_rostering`). All Phase 3 work stays local on
`factory/phase-3-timesheets`. Times are stored as UTC ISO timestamps and
displayed/grouped by local calendar week in the business timezone (default
`Australia/Sydney`, read from settings where feasible); durations/payable time
are integer minutes; server time is authoritative for clock/audit timestamps;
money is not part of Phase 3. Keep Phase 1/2 tests and contracts intact
(including `timesheet_entries` insertability with only
`employee_id, shift_id, created_at`, and Phase 2 shift guards that block
deleting/unpublishing/PATCH-to-draft shifts with linked timesheet entries).

### P3-T1 Migration 003, schema extensions and pure timesheet domain helpers

- **Scope:** add additive migration `003_phase3_timesheets` (keep Phase 2
  schema/tests intact):
  - `clock_sessions`: id, employee_id (FK users), shift_id nullable (FK
    shifts; scheduled clock-in link), location_id, area_id, started_at,
    ended_at nullable, notes, created_at, updated_at. Enforce at most one
    active (`ended_at IS NULL`) session per employee (partial unique index or
    equivalent) and validate in store/transaction.
  - `clock_breaks`: id, clock_session_id (FK clock_sessions), started_at,
    ended_at nullable, created_at. Multiple breaks per session; duration never
    negative; at most one active break per session (enforced/validated).
  - Extend `timesheet_entries` via nullable/defaulted columns so existing
    Phase 2 minimal inserts still work: location_id, area_id, work_date (local
    date), started_at, ended_at, break_minutes, payable_minutes,
    scheduled_start_at/scheduled_end_at/scheduled_break_minutes/
    scheduled_payable_minutes nullable, notes, status (`pending|approved|rejected`,
    default pending), rejection_reason, approved_by/approved_at,
    rejected_by/rejected_at, edited_by/edited_at, resubmitted_at, pay_run_id
    (nullable; Phase 4 links finalised pay runs), created_at, updated_at,
    submitted_by/source (clock|manual|edit) as needed. Ensure existing Phase 2
    tests that insert only `(employee_id, shift_id, created_at)` remain green
    and the Phase 2 linked-timesheet delete/unpublish guards still work.
  - Indexes for employee/status/work_date/shift/pay_run.
- **Pure domain helpers (testable module, e.g. `src/lib/timesheets.ts`, no
  DB/React imports):** actual duration minutes from start/end (UTC, handling
  cross-midnight), summed unpaid break minutes, payable minutes = duration −
  breaks (> 0 validation), scheduled payable minutes from linked published
  shift, variance = actual payable − scheduled payable (null/0 when
  unscheduled per contract), late/early indicators (actual start vs scheduled
  start, actual end vs scheduled end — exact thresholds documented in Phase 3
  acceptance contract), status transition guards (pending→approved/rejected;
  rejected→pending resubmit; approved→pending reopen only when not linked to a
  finalised pay run; approved entries immutable except reopen; audit
  editor/time), local week grouping helper in business timezone, and entry
  input validation (start < end, break >= 0, break < span, max 24h consistent
  with Phase 2 shift rules unless contract says otherwise).
- **Acceptance criteria:** AC-19, AC-20, AC-21, AC-22, AC-23 (groundwork),
  AC-33.
- **Automated validation:** `npm test` (new unit tests for duration/payable/
  variance/late/early/state transitions/audit/week grouping/validation,
  migration idempotence, minimal timesheet insert compatibility); `npm run
  db:reset`; `npm run gate`.
- **Manual validation:** `npm run db:reset` clean on existing Phase 2 DB and
  fresh DB; no DB files tracked.
- **Dependencies or blockers:** verified Phase 2 HEAD.
- **Rollback:** revert P3-T1 commits; migrations additive and `db:reset`
  restores baseline.

### P3-T2 Clock in/out, breaks and notes APIs + clock UI (mobile Home + desktop)

- **Scope:** server-authoritative clock session lifecycle APIs with Phase 1/2
  auth/validation/error conventions:
  - clock status/context for the signed-in employee (active session with
    elapsed/break state and notes; today's published assigned shifts at their
    location for scheduled clock-in; locations/areas for unscheduled);
  - clock in as a **scheduled** shift (today's published assigned shift,
    linked `shift_id`) or **unscheduled** (location + area), optional note;
    reject if already active (`409`), invalid/inactive/wrong-role/wrong-shift
    payloads, or deleted/unpublished shift; server timestamp only (never trust
    client times); create active `clock_sessions` row atomically;
  - start break / end break (multiple breaks accumulate; active break state;
    cannot start duplicate break; cannot end when none active; non-negative
    duration; reject after clock-out);
  - add/update notes while clocked in or on clock-out;
  - clock out: server timestamp, auto-close any active break at clock-out time,
    compute actual duration − summed breaks = payable minutes (> 0), create
    pending `timesheet_entries` row linked to the scheduled shift when
    applicable, snapshot scheduled start/end/break/payable from the linked
    published shift, store actual start/end/break/payable/notes/work_date/
    location/area and audit fields; single transaction/atomic; no write while
    offline (network required; no offline mutation caching/queue).
- **UI:** mobile Home clock card and desktop equivalent (e.g. Home or
  `/timesheets` top card per contract): current time display, today's
  scheduled shift choices, unscheduled location/area selects, clock-in button,
  active elapsed timer + break state/controls, notes input, clock-out with
  confirmation/validation errors shown accessibly; no client-trusted timestamps
  (server response drives state); poll/refresh-free/simple refresh per contract;
  reachable for employee + manager (manager can clock if they have profile);
  responsive 390px/1280px with no horizontal overflow, accessible labels/touch
  targets/reduced-motion respected.
- **Acceptance criteria:** AC-19, AC-20, AC-21 (creation), AC-18
  (notifications only where specified; none required for clock itself unless
  contract says), AC-33.
- **Automated validation:** `npm test` (state/validation/transaction tests);
  `npm run test:e2e` (scheduled and unscheduled clock-in, double clock-in
  refused, breaks multiple + auto-close on clock-out, notes persistence,
  payable hours calculation, offline write attempt fails cleanly, mobile 390px
  + desktop clock card, no overflow); `npm run gate`.
- **Manual validation:** mobile Home clock card visual/UX check against
  `deputy_extract_taste` mobile taste; desktop clock card check; verify
  elapsed timer/break state updates.
- **Dependencies or blockers:** P3-T1; Phase 2 published shifts.
- **Rollback:** revert P3-T2 commits; Home/Timesheets clock UI returns to
  placeholder/read-only state.

### P3-T3 Employee timesheet APIs and `/timesheets` weekly view

- **Scope:** employee self-service timesheets:
  - list own entries grouped by local week (business timezone) with total
    payable hours per week/entry, filters by week/date/status if in contract;
    never expose other employees' entries;
  - view entry detail with scheduled start/end (when linked), actual
    start/end, unpaid break, payable hours, variance, late/early indicators,
    notes, status, rejection reason, approval metadata (who/when), editor/time
    audit fields;
  - edit own **pending** or **rejected** entry start/end/break/notes with same
    validation as clock-out; approved entries read-only; cannot edit others
    (`403`/`404` without data change); edits record `edited_by` and
    `edited_at` audit fields; rejected entry edit/resubmit transitions to
    `pending` with `resubmitted_at`/audit;
  - manual/pending edits recompute actual duration/payable/variance/late/early
    while preserving scheduled snapshot fields for linked shifts.
- **UI:** replace `/timesheets` placeholder for employees: week cards/table
  grouped by week with total payable hours and Pending/Approved/Rejected pills
  (non-colour text cue), scheduled vs actual/variance display, notes, edit
  dialog for pending/rejected entries, Resubmit action for rejected entries,
  audit metadata display; mobile 390px and desktop 1280px layouts with no
  overflow; empty states; accessible labels/focus/Escape/backdrop close via
  existing accessible `Modal`.
- **Acceptance criteria:** AC-21, AC-22 (employee-visible data), AC-23,
  AC-3, AC-33.
- **Automated validation:** `npm test` (own-only authorization, edit rules,
  state transitions/audit, variance/recalc); `npm run test:e2e` (employee
  weekly grouping/totals/status pills desktop + mobile, edit pending entry
  persists + audit, rejected resubmit loop, approved read-only, cross-user
  access denied, no overflow); `npm run gate`.
- **Manual validation:** mobile week cards + desktop table visual review
  against taste; verify audit editor/time visible after edit.
- **Dependencies or blockers:** P3-T1, P3-T3 contract with P3-T4.
- **Rollback:** revert P3-T3 commits; `/timesheets` returns to placeholder for
  employee.

### P3-T4 Manager timesheet review APIs and UI (filters, variance, manual entries, approvals, notifications)

- **Scope:** manager-only review flows (employee role `403`):
  - list all employees' timesheet entries with filters by week/date range,
    location, employee and status; include employee names, scheduled vs
    actual, break, payable hours, variance, late/early indicators, notes,
    rejection reason, approval/rejection metadata, audit fields;
  - edit pending/rejected entries (start/end, break, notes) with same
    validation/recalc; add **manual timesheet entries** for missed shifts
    (employee, location, area, start/end UTC-or-local per contract, break,
    notes) with same validation as clock-out, creating pending entry with
    audit fields; employee/location/area must exist/active;
  - approve pending entry (stores approved_by/approved_at; notifies employee
    `timesheet_approved`), reject with required reason (stores
    rejected_by/rejected_at/rejection_reason; notifies employee
    `timesheet_rejected`), reject→edit→resubmit/approve loop works;
  - bulk approve selected pending entries atomically/idempotently with
    per-entry validation and notifications; reject/approve non-pending
    conflicts return `409` without partial changes;
  - reopen an approved entry to pending only when **not** included in a
    finalised pay run (Phase 3: `pay_run_id IS NULL` / no finalised-pay-run
    link; Phase 4 will add finalised runs) with audit/metadata handling and
    consistent error (`409`) when locked; employees notified as contract
    requires;
  - all mutations server-authorized/validated/transactional; consistent
    `{error}` JSON.
- **UI:** manager `/timesheets` review workspace desktop + mobile: filters
  (week/date, location, employee, status), variance and late/early indicators,
  inline/dialog edit, manual entry dialog, approve/reject with reason input,
  row checkboxes + bulk approve, reopen action (hidden/disabled when locked),
  approval metadata and audit display, empty/error states; no horizontal
  overflow at 390px/1280px; accessible dialogs/keyboard.
- **Acceptance criteria:** AC-21, AC-22, AC-18 (employee notifications),
  AC-3, AC-33.
- **Automated validation:** `npm test` (state transitions, reason required,
  bulk atomicity, reopen lock logic, manual entry validation, audit fields,
  notifications); `npm run test:e2e` (manager filter/edit/approve/reject/bulk/
  reopen/manual entry flows desktop + mobile, employee notifications created,
  rejected edit/resubmit loop, cross-role/cross-user denied, no overflow);
  `npm run gate`.
- **Manual validation:** manager review workspace desktop + 390px visual/UX
  check; verify variance/late-early display on scheduled vs unscheduled entry.
- **Dependencies or blockers:** P3-T1, P3-T2, P3-T3.
- **Rollback:** revert P3-T4 commits; manager `/timesheets` returns to
  placeholder; entries/clock data remain in DB.

### P3-T5 Phase 3 authorization, offline-write, regression, docs and gate hardening

- **Scope:** consolidate/extend unit + E2E coverage for AC-19..AC-23 (desktop
  + 390px mobile); explicit authorization/own-resource/role tests on every new
  endpoint/page; verify offline clock/timesheet write attempts fail cleanly and
  are never cached/queued by the service worker (Phase 5 adds offline
  read-only caching later); verify Phase 1/2 tests unchanged and green; update
  `README.md` (clock in/out, breaks, timesheets walkthrough; demo accounts) and
  `AGENTS.md` if needed; `git diff --check`; no secrets/generated DBs/stray/
  `.pipeline`/taste files tracked; run `npm run db:reset`, `npm run gate`,
  `npm run test:e2e`.
- **Acceptance criteria:** AC-19, AC-20, AC-21, AC-22, AC-23 + regression
  AC-1..AC-18, AC-33, AC-34, AC-35.
- **Automated validation:** `npm run db:reset`; `npm run gate`; `npm run
  test:e2e`; `git diff --check`; `git status --short`.
- **Manual validation:** end-to-end employee + manager walkthrough from fresh
  `db:reset`: scheduled clock-in/break/clock-out → pending entry with scheduled
  variance; unscheduled clock-in/out; manager edit/manual entry/approve/reject/
  bulk/reopen; employee weekly view/edit/resubmit; notifications; desktop +
  390px visual/taste check; no horizontal overflow.
- **Dependencies or blockers:** P3-T1–P3-T4.
- **Rollback:** revert specific task commits; final Phase 3 rollback is
  reverting all `factory/phase-3-timesheets` commits locally.

## Phase 3 acceptance contract (adopted at /acceptance, 2026-12-25)

These are the exact test-harness interfaces the Phase 3 red acceptance tests in
`tests/acceptance/` and `e2e/` address. They are derived from `SPEC.md`
AC-19..AC-23 (plus AC-3/AC-18/AC-33/AC-35 and Phase 1/2 regression) and
P3-T1..P3-T5; the Implementer must wire the app to them without changing product
scope. All dates are local `Australia/Sydney` calendar dates `YYYY-MM-DD`, clock
times local 24-hour `HH:MM`, and all API timestamps are UTC ISO-8601 strings
(`...Z`). Durations/breaks/payable/variance are integer minutes; hours are
numeric minutes / 60 rounded to at most 2 decimals; money is out of Phase 3
scope. All API errors use the Phase 1 consistent `{ "error": string }` JSON
shape with `400/401/403/404/409` and never leak stacks/hashes/tokens/passwords.

### Schema (migration `003_phase3_timesheets`)

`npm run db:reset` on an empty or existing Phase 1/2 DB must apply
`003_phase3_timesheets` (row in `migrations`) additively without breaking the
Phase 1/2 tables/seed, and repeated `db:reset` must stay deterministic. New
tables/columns (snake_case; extra columns/indexes allowed):

- `clock_sessions`: `id, employee_id, shift_id (nullable), location_id, area_id, started_at, ended_at (nullable), notes, created_at, updated_at`.
  Partial unique index enforcing at most one active (`ended_at IS NULL`) session
  per employee (e.g. `ON clock_sessions(employee_id) WHERE ended_at IS NULL`).
- `clock_breaks`: `id, clock_session_id, started_at, ended_at (nullable), created_at`.
  Partial unique index enforcing at most one active break per session (e.g.
  `ON clock_breaks(clock_session_id) WHERE ended_at IS NULL`). Break rows are
  multiple per session.
- `timesheet_entries`: retain the Phase 2 minimal columns `id, employee_id, shift_id, created_at`
  and add nullable/defaulted columns: `location_id, area_id, work_date, started_at, ended_at, break_minutes` (default 0), `payable_minutes, scheduled_start_at, scheduled_end_at, scheduled_break_minutes, scheduled_payable_minutes, notes` (default `''`), `status` (default `'pending'`, CHECK `pending|approved|rejected`), `rejection_reason, approved_by, approved_at, rejected_by, rejected_at, edited_by, edited_at, resubmitted_at, pay_run_id, source` (default `'clock'`), `created_by, updated_at`.
  Every new column must be nullable or defaulted so the Phase 2 minimal insert
  `INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (...)`
  still succeeds (defaults yield `status='pending'`, `break_minutes=0`, `notes=''`).
  `pay_run_id` is the Phase 3 finalised-pay-run lock hook (`NULL` = reopenable;
  non-NULL = locked in a finalised pay run; Phase 3 has no pay-run table, tests
  seed `pay_run_id` directly to simulate a lock). Indexes on
  `(employee_id, work_date)`, `status` and `pay_run_id` are expected.

### Pure domain helpers (`src/lib/timesheets.ts`, P3-T1)

`src/lib/timesheets.ts` must exist and export these pure functions/values (no
DB/React imports; may import pure helpers from `./rostering`), exercised by
`tests/acceptance/ac-19-to-23-domain.test.mjs`:

- **Input validation** —
  `validateTimesheetInput({ startedAt, endedAt, breakMinutes?, notes?, timezone? })`
  returns `{ ok, errors, durationMinutes?, payableMinutes?, breakMinutes?, workDate? }`:
  timestamps must parse as valid ISO instants with `startedAt < endedAt`; span
  must be `<= 1440` minutes; `durationMinutes = floor((endedAt - startedAt) / 60000)`;
  `breakMinutes` (default 0) must be an integer `>= 0` and `< durationMinutes`;
  `payableMinutes = durationMinutes - breakMinutes` must be `> 0`; notes
  optional string max 1000 chars; `workDate` is the local date of `startedAt`
  in `timezone` (default `Australia/Sydney`). Invalid input → `ok:false` and a
  non-empty `errors` string array (no throw). Equal/reversed times, negative
  break, break `>=` span, spans over 24h, sub-minute/zero-payable inputs and
  invalid ISO/notes are all rejected.
- **Metrics** —
  `computeTimesheetMetrics({ startedAt, endedAt, breakMinutes, scheduledStartAt?, scheduledEndAt?, scheduledBreakMinutes?, timezone? })`
  returns `{ workDate, durationMinutes, payableMinutes, scheduledPayableMinutes, varianceMinutes, varianceHours, lateMinutes, earlyMinutes, isLate, isEarly }`.
  Linked iff both `scheduledStartAt` and `scheduledEndAt` are supplied:
  `scheduledPayableMinutes = floor((scheduledEndAt - scheduledStartAt) / 60000) - (scheduledBreakMinutes ?? 0)`;
  `varianceMinutes = payableMinutes - scheduledPayableMinutes`;
  `varianceHours = round2(varianceMinutes / 60)`; `lateMinutes = max(0, floor((startedAt - scheduledStartAt) / 60000))`
  and `isLate = lateMinutes > 5`; `earlyMinutes = max(0, floor((scheduledEndAt - endedAt) / 60000))`
  and `isEarly = earlyMinutes > 5` (5-minute grace, strictly greater). When
  unscheduled: `scheduledPayableMinutes`, `varianceMinutes`, `varianceHours`
  are `null` and `lateMinutes/earlyMinutes` are `0`, `isLate/isEarly` `false`.
- **Breaks/duration** —
  `sumBreakMinutes(breaks, { asOf? })` floors each break's `(endedAt ?? asOf) - startedAt`
  to whole minutes, clamps negative durations to 0 and sums them (active break
  uses `asOf`, or 0 if neither `endedAt` nor `asOf`). Each break has
  `{ startedAt, endedAt? }`.
  `computeClockMetrics({ startedAt, endedAt?, breaks, asOf?, timezone? })`
  returns `{ elapsedMinutes, breakMinutes, payableMinutes, isOnBreak, activeBreakId }`:
  `elapsedMinutes = max(0, floor(((endedAt ?? asOf) - startedAt) / 60000))`,
  `breakMinutes = sumBreakMinutes(breaks, { asOf: endedAt ?? asOf })`,
  `payableMinutes = max(0, elapsedMinutes - breakMinutes)`, `isOnBreak` true iff
  a break has no `endedAt`, `activeBreakId` that break's `id` (or `null`).
- **State machine** —
  `canTransitionTimesheetStatus(from, action, opts?)` returns `{ ok, to?, error? }`.
  Actions: `edit` (pending|rejected → same status; approved rejected),
  `approve` (pending→approved), `reject` (pending→rejected), `resubmit`
  (rejected→pending), `reopen` (approved→pending only when `opts.payRunId` is
  `null`/`undefined`; a non-null `payRunId` fails with an error matching
  `/pay run|locked|finalis/i`). Any other from/action combination fails
  (`ok:false`, non-empty `error`).
- **Week grouping** —
  `groupEntriesByWeek(entries, { weekStart? = "monday" } = {})` groups by the
  business-timezone week containing each entry's `workDate` (Mon–Sun by
  default) using `weekBounds`; returns groups sorted by `weekStart` descending
  (`{ weekStart, weekEnd, totalPayableMinutes, totalPayableHours, entryIds, entries }`)
  with entries sorted by `startedAt` ascending then `id` ascending, and totals
  summing all included entries regardless of status.

### HTTP/API contract

All endpoints require the Phase 1 session cookie; unauthenticated calls return
`401` JSON. Unknown fields in mutation bodies are rejected `400` (consistent
with `rejectUnknownKeys` in existing routes); invalid/enum/numeric/ID payloads
return `400` and cause no partial writes; nonexistent entity IDs in payloads →
`400` (path IDs → `404` when unknown). Own-resource/role violations return
`403` without changing data (read of another employee's timesheet entry or list
filter → `403`; unknown entry → `404`). Clock and own-timesheet endpoints are
available to any signed-in user with an employee profile (employees and manager
Maya); manager-only endpoints return `403` to employees.

**Clock JSON:**
- `ClockBreak`: `{ id, clockSessionId, startedAt, endedAt, durationMinutes, active }`.
- `ClockSession`: `{ id, employeeId, shiftId` (number|null), `locationId, locationName, areaId, areaName, startedAt, endedAt` (ISO|null), `notes, active` (boolean), `elapsedMinutes, breakMinutes, payableMinutes, isOnBreak` (boolean), `activeBreak: ClockBreak|null, breaks: ClockBreak[], createdAt, updatedAt }`.
- `GET /api/clock` → `200 { serverNow, activeSession: ClockSession|null, scheduledShifts: Shift[], locations: [{ id, name }], areas: [{ id, name }] }`.
  `scheduledShifts` are the caller's **published assigned** shifts for today
  (`work_date` = today in business timezone), using the Phase 2 Shift JSON.
  `activeSession` is only the caller's own active session.
- `POST /api/clock-in` → `201 { session }`. Body is either `{ shiftId, notes? }`
  (scheduled clock-in) or `{ locationId, areaId, notes? }` (unscheduled);
  mixing/omitting both forms → `400`. Server sets `started_at` = request server
  time (never client-supplied; timestamps are unknown fields → `400`); notes
  default `''` max 1000. If caller already has an active session → `409` with no
  new row. Scheduled validation: unknown/draft/unpublished shift → `404`;
  published shift assigned to another employee → `403`; shift not today in
  business timezone → `400` (error matching `/today/i`); location/area derive
  from the shift. Unscheduled validation: location/area must exist (`400`) and
  active caller required. Creates the `clock_sessions` row atomically.
- `POST /api/clock-out` (optional body `{ notes? }`; `{}` allowed) → `200 { session, entry }`:
  requires caller's active session else `409`; server sets `ended_at` = now,
  auto-closes any active `clock_breaks` row at that same timestamp, computes
  `durationMinutes = floor((ended_at - started_at) / 60000)`,
  `breakMinutes = rounded-down summed closed break minutes`,
  `payableMinutes = durationMinutes - breakMinutes`. If `payableMinutes <= 0`
  (including a zero/sub-minute span, `durationMinutes <= 0`, or a break
  covering the span, `breakMinutes >= durationMinutes`), return `400 { error }`
  with **no** `timesheet_entries` row created and **no** partial writes: the
  clock session remains active (`active:true`, `endedAt:null`), any active
  break remains active with `endedAt:null` (notes/state unchanged), and there
  is no closed session/break or leaked entry. Do not force a 60-second
  validation window or substitute a minimum payable of 1 minute in clock-out or
  on read. On success creates a `pending` `timesheet_entries` row in the same
  transaction with `employee_id`, `shift_id` (when scheduled),
  `location_id/area_id`, `work_date` (local date of `started_at`),
  `started_at/ended_at`, `break_minutes`, `payable_minutes`, `notes`,
  `source='clock'`, `created_by=employee_id`, `created_at`; when scheduled also
  snapshots `scheduled_start_at`, `scheduled_end_at`,
  `scheduled_break_minutes`, `scheduled_payable_minutes` from the linked
  published shift. Persisted `payable_minutes` equals
  `durationMinutes - breakMinutes` from the actual stored timestamps/breaks (no
  min-1 patch). `session` reflects the ended state (`active:false`, `endedAt`,
  breaks closed); `entry` is the `TimesheetEntry` JSON. Acceptance tests must
  backdate a clock session via the existing fixture hook before expecting a
  successful clock-out; an immediate/sub-minute clock-out is expected to
  reject `400` with the session still active and no entry.
- `POST /api/clock/breaks/start` (body `{}`) → `201 { session, break }`:
  requires active session (`409` otherwise) and no active break (`409`
  otherwise); server `started_at` = now.
- `POST /api/clock/breaks/end` (body `{}`) → `200 { session, break }`: requires
  active session and an active break (`409` otherwise); server `ended_at` =
  now, never before `started_at` (negative duration rejected `400`/`409` without
  negative persisted values). Further break/notes/clock-out calls after
  clock-out return `409`.
- `PATCH /api/clock/notes` body `{ notes }` (required string max 1000, empty
  allowed) → `200 { session }`; requires active session (`409` otherwise) and
  persists notes.

**TimesheetEntry JSON:**
`{ id, employeeId, employeeName, shiftId (number|null), locationId, locationName, areaId, areaName, workDate, startedAt, endedAt, breakMinutes, payableMinutes, payableHours, scheduledStartAt (ISO|null), scheduledEndAt (ISO|null), scheduledBreakMinutes (number|null), scheduledPayableMinutes (number|null), varianceMinutes (number|null), varianceHours (number|null), isLate (boolean), lateMinutes, isEarly (boolean), earlyMinutes, status ("pending"|"approved"|"rejected"), rejectionReason (string|null), notes, source ("clock"|"manual"), createdBy (number|null), createdByName, createdAt, updatedAt, approvedBy (number|null), approvedByName, approvedAt (ISO|null), rejectedBy (number|null), rejectedByName, rejectedAt (ISO|null), editedBy (number|null), editedByName, editedAt (ISO|null), resubmittedAt (ISO|null), payRunId (number|null) }`.
Metrics (`payableMinutes`, variance, late/early) are recomputed on read/write
from the actual stored timestamps/breaks using the pure helpers; linked
fields/variance/late/early derive from the scheduled snapshot when `shiftId` is
non-null, otherwise `varianceMinutes/varianceHours` are `null` and late/early
false/0. All persisted/returned/read metrics must be mutually consistent with
the stored actual/scheduled timestamps and breaks: `durationMinutes =
floor((endedAt - startedAt) / 60000)`, `payableMinutes = durationMinutes -
breakMinutes` (no min-1 read-time patch; a stored sub-minute clock entry with
zero break reads `payableMinutes = 0` / `payableHours = 0`),
`varianceMinutes = payableMinutes - scheduledPayableMinutes`, `varianceHours =
round2(varianceMinutes / 60)`, `lateMinutes = max(0, floor((startedAt -
scheduledStartAt) / 60000))`, `isLate = lateMinutes > 5`, `earlyMinutes =
max(0, floor((scheduledEndAt - endedAt) / 60000))`, `isEarly = earlyMinutes >
5`.

- **List** — `GET /api/timesheets?weekStart=&date=&locationId=&employeeId=&status=&q=`:
  - Employees get **own entries only**; a `employeeId` query naming another
    employee → `403`; omitted/own `employeeId` allowed. Managers get all
    entries; optional filters: `weekStart` must be a Monday `YYYY-MM-DD`
    (`400` otherwise) selecting entries whose `workDate` is in that local
    Mon–Sun week; `date` `YYYY-MM-DD` single work date; `locationId`; `employeeId`;
    `status` in `pending|approved|rejected` (`400` otherwise); `q` optional text
    filter over employee name/notes. Invalid dates/query ints/unknown query
    location → `400`.
  - `200 { entries: TimesheetEntry[], weeks: [{ weekStart, weekEnd, totalPayableMinutes, totalPayableHours, entryIds, entries }], totalPayableMinutes, totalPayableHours }`.
    `weeks` groups the filtered `entries` via `groupEntriesByWeek` (newest week
    first; totals sum all returned entries regardless of status); `entries` flat
    list newest `workDate`/`startedAt` first (deterministic: `workDate DESC, startedAt DESC, id DESC`).
- **Detail** — `GET /api/timesheets/[id]` → `200 { entry }`; employee may read
  only own (`403` for another employee's row, `404` unknown); manager any.
- **Edit** — `PATCH /api/timesheets/[id]` body subset of
  `{ startedAt?, endedAt?, breakMinutes?, notes? }` (at least one editable
  field; unknown fields → `400`). Allowed for own pending/rejected entries
  (employees) and any pending/rejected entry (manager); foreign employee →
  `403`; approved entry → `409` (changes nothing); missing/unknown entry →
  `404`. Validates the resulting complete input with the same rules as
  clock-out (`validateTimesheetInput`: start < end, span <= 24h, break integer
  `>=0 < duration`, payable > 0; sub-minute/zero-payable/break-covered spans
  rejected; notes max 1000) → `400` on failure with no change. Overnight
  entries (end local date after start local date, span <=24h) are valid.
  Recomputes `duration/payable/work_date` (from `startedAt` local date)
  and metrics; never changes `status` (editing rejected keeps `rejected`);
  records `edited_by` = acting user id, `edited_at`, `updated_at`; preserves
  scheduled snapshot fields. Returns `200 { entry }`.
- **Manual entry** — `POST /api/timesheets` (manager-only; employee `403`)
  body `{ employeeId, locationId, areaId, startedAt, endedAt, breakMinutes?, notes? }`
  (unknown fields → `400`; no `shiftId`). Employee must exist and be active
  (`400` invalid/inactive), location/area must exist (`400`). Same timing/break
  validation as clock-out (`400` for invalid ranges, sub-minute/zero-payable/
  break-covered spans, with no row created; `workDate` from local `startedAt`;
  overnight entries ending on the next local day are valid). Creates an
  unscheduled `source='manual'` pending entry with `shift_id`/scheduled fields
  null, `created_by` = manager id, `created_at/updated_at`; returns
  `201 { entry }`.
- **Approve** — `POST /api/timesheets/[id]/approve` (manager-only, body `{}`) →
  `200 { entry }`: only pending (`409` otherwise, including already
  approved/rejected); sets `status='approved'`, `approved_by` = manager id,
  `approved_at` = now, `updated_at`; clears no other fields; creates a
  `timesheet_approved` notification for the entry's employee
  (`entityType:'timesheet_entry'`, `entityId: entry.id`, non-empty `title` with
  `Timesheet approved`, non-empty `body`).
- **Reject** — `POST /api/timesheets/[id]/reject` (manager-only) body
  `{ reason }` (required non-empty after trim, max 1000; missing/blank → `400`
  no change) → only pending (`409` otherwise) → `200 { entry }`: sets
  `status='rejected'`, `rejection_reason`, `rejected_by` = manager id,
  `rejected_at` = now, `updated_at`; creates a `timesheet_rejected` notification
  for the employee with non-empty title/body whose body includes the reason
  string (`entityType:'timesheet_entry'`, `entityId: entry.id`).
- **Resubmit** — `POST /api/timesheets/[id]/resubmit` body `{}` (owner employee
  or manager; other employee `403`) → only rejected (`409` otherwise) →
  `200 { entry }`: sets `status='pending'`, `resubmitted_at` = now,
  `rejection_reason = NULL`, `updated_at` (approval fields stay null); audit
  edit fields preserved. (Rejected → edit → resubmit → approve loop works.)
- **Reopen** — `POST /api/timesheets/[id]/reopen` (manager-only, body `{}`) →
  only approved (`409` otherwise) and only when `pay_run_id IS NULL`; when
  `pay_run_id IS NOT NULL` → `409` error matching `/pay run|locked|finalis/i`
  with no changes. Success: `status='pending'`, `approved_by/approved_at = NULL`,
  `rejection_reason = NULL`, `edited_by` = manager id, `edited_at` = now,
  `updated_at`; returns `200 { entry }`.
- **Bulk approve** — `POST /api/timesheets/bulk-approve` (manager-only) body
  `{ ids: number[] }` (non-empty array of unique positive integers; duplicates/
  empty/invalid → `400`) → validates every id atomically: unknown id → `404`,
  any entry not pending → `409`; on any failure **no** entry changes and no
  notification is created. On success all selected entries become approved with
  the same metadata as single approve, one `timesheet_approved` notification
  per entry, returns `200 { entries: TimesheetEntry[], approvedCount }`.
- **Notifications:** approval/rejection only create the types above for the
  timesheet's owning employee (never other users); existing Phase 2
  notification list/read endpoints deliver them newest-first.

**Error status summary:** unauthenticated `401`; employee hitting
manager-only endpoints (`POST /api/timesheets`, approve/reject/reopen/bulk) or
another employee's resources `403`; unknown path ids `404`; draft/unpublished
shift clock-in `404`; second active clock-in / break-state conflicts /
duplicate bulk ids already non-pending / approved-edit or wrong-status
transition / reopen locked `409`; malformed/unknown fields/out-of-range payloads
`400`; invalid JSON `400`.

### UI, responsive and accessibility contract (AC-19..AC-23, AC-35)

All authenticated pages keep the Phase 1 shell, visible `h1`, labels and
`role="alert"` errors, keyboard reachability, Escape/backdrop dialog close via
`Modal`, touch targets `>= 40px` on mobile primary controls, and no horizontal
overflow at 1280px or 390px. Errors from API actions render in the documented
`role="alert"` region and never cause optimistic state changes.

**Home clock card (`/home`, desktop + mobile):** `[data-testid="clock-card"]`
visible for employees and manager Maya. Contains `[data-testid="clock-now"]`
(current business-timezone time text). When no active session:
- radio options `Scheduled shift` and `Unscheduled shift` (accessible radio
  labels); selecting Scheduled shows select labelled `Today's shift` (first
  option `Choose a shift` value `""`, then today's published assigned caller
  shifts with option value = shift id and text including `start12 – end12 ·
  area`); selecting Unscheduled shows selects labelled `Clock location`
  (options locations) and `Clock area` (options areas); both modes show
  `Clock notes` input/textarea; primary button `Clock in`;
  `[data-testid="clock-error"]` has `role="alert"` (only while error present).
- Error from API (e.g. `409`) renders in `[data-testid="clock-error"]`, leaves
  form usable and no active state.
- **Offline writes:** when offline (`navigator.onLine === false` or fetch
  fails), Clock in / Clock out / Start break / End break / Save notes must fail
  cleanly: show a visible error in `[data-testid="clock-error"]` matching
  `/online|network|offline/i`, do not optimistically enter/modify active state
  and do not queue a retry; after reconnect/reload no session/entry exists
  unless the user acts again.
When active: `[data-testid="active-clock"][data-on-break="true|false"]` visible
(clock-in form hidden) containing `[data-testid="clock-elapsed"]` text
`{h}h {mm}m` (e.g. `2h 00m`, from server session startedAt/elapsed),
`[data-testid="clock-break-state"]` text `On break` or `Working`,
`[data-testid="clock-break-total"]` text `Break: {n} min`; button `Start break`
only when not on break, button `End break` only when on break; notes input
labelled `Clock notes` + button `Save notes` (persists via PATCH notes); button
`Clock out` (calls clock-out; on success active container disappears and the
clock-in form returns). Errors render in `[data-testid="clock-error"]`.
Mobile primary buttons (`Clock in`, `Clock out`, `Start break`, `End break`,
`Save notes`) are at least 40px tall at 390px.

**Employee `/timesheets` (desktop + mobile):** `h1` includes `Timesheets`;
container `[data-testid="employee-timesheets"]`; `[data-testid="timesheet-error"]`
`role="alert"` for action errors. Week groups
`[data-testid="timesheet-week"][data-week-start="YYYY-MM-DD"][data-total-payable-minutes="<int>"]`
newest first, each with `[data-testid="timesheet-week-total"]` text
`{hours} h` (minutes/60, up to 2 decimals, e.g. `7.5 h`, `13.5 h`, `4 h`).
Entries nested in their week:
`[data-testid="timesheet-entry"][data-entry-id][data-status="pending|approved|rejected"][data-work-date]`
with:
- `[data-testid="entry-date"]` visible date text;
- `[data-testid="entry-actual"]` `Actual {start12} – {end12}`;
- `[data-testid="entry-scheduled"]` only when linked: `Scheduled {start12} – {end12}`;
- `[data-testid="entry-break"]` `Break: {n} min`;
- `[data-testid="entry-payable"][data-payable-minutes]` `Payable: {hours} h`;
- `[data-testid="entry-variance"][data-variance-minutes]` only when linked:
  `Variance: {signedHours} h` (prefix `+` for positive, `-` for negative);
- `[data-testid="entry-late"]` only when `isLate`, text `Late`;
  `[data-testid="entry-early"]` only when `isEarly`, text `Early`;
- `[data-testid="entry-status"]` text `Pending`/`Approved`/`Rejected` (text
  cue, not colour only); `[data-testid="entry-notes"]` when notes non-empty;
  `[data-testid="entry-rejection-reason"]` when rejected (contains reason);
  `[data-testid="entry-approval-meta"]` when approved (contains approver name
  and `<time datetime>` of approval); `[data-testid="entry-audit-meta"]` when
  edited (contains editor name and `<time datetime>` of edit).
- Pending/rejected rows expose button `Edit`; rejected rows expose button
  `Resubmit` (resubmits and updates row to Pending without a dialog); approved
  rows expose neither.
- `Edit` opens `role="dialog"` accessible name `Edit timesheet entry` prefilled
  with labelled inputs `Date` (date; the local start date), `Start time`,
  `End date` (date; a distinct input from `Date`, initialized from the entry's
  local end date, so an overnight entry is prefilled with the next local day),
  `End time`, `Unpaid break (minutes)`, `Notes`; buttons `Save entry`,
  `Cancel`. Tests locate the new control as `getByLabel(/^end date$/i)` on a
  `type="date"` input; the `Date` label remains the start date. `startedAt` is
  computed from `Date` + `Start time` and `endedAt` from `End date` + `End
  time` in the business timezone. Saving an overnight edit (end local date
  after start local date) succeeds, closes the dialog, refreshes the row and
  recalculates payable/variance/audit metadata without a validation alert;
  server validation errors (including same-date `End time <= Start time` or a
  zero/sub-minute/break-covered span) show in `role="alert"` inside the dialog
  keeping it open and changing nothing. Escape/backdrop closes and restores
  focus. Dialog fits inside 390px and 1280px without horizontal overflow; mobile
  row `Edit`/`Resubmit` controls are at least 40px tall.

**Manager `/timesheets` (desktop + mobile):** `h1` includes `Timesheets`;
container `[data-testid="manager-timesheets"]`;
`[data-testid="timesheet-error"]` `role="alert"`. Filter bar
`[data-testid="timesheet-filters"]`: input labelled `Week of` (`type="date"`,
filters to local Mon–Sun week), selects labelled `Location` (option
`All locations` value `""` + locations), `Employee` (`All employees` value
`""` + active staff full names), `Status` (`All statuses` `""`, `Pending`,
`Approved`, `Rejected`), and button `Clear filters`; filters apply immediately
on change. List rows
`[data-testid="manager-timesheet-entry"][data-entry-id][data-status][data-employee-id]`
show `[data-testid="entry-employee"]`, date, and the same detail selectors as
employee rows (`entry-scheduled`, `entry-actual`, `entry-break`,
`entry-payable` with data attrs, `entry-variance`, `entry-late`,
`entry-early`, `entry-status`, `entry-notes`, `entry-rejection-reason`,
`entry-approval-meta`, `entry-audit-meta`); approved locked rows
(`payRunId != null`) show `[data-testid="entry-locked"]` text and a `Reopen`
button with `disabled`. Row controls: pending rows have checkbox
`[data-testid="entry-select"]` with accessible name `Select entry {id}`,
`Edit`, `Approve`, `Reject`; rejected rows have `Edit`; approved rows have
`Reopen` (enabled only when `payRunId == null`). Toolbar button
`Approve selected` (disabled when no selection) bulk-approves selected pending
rows, clears selection and refreshes. `Approve`/`Reopen` act directly and
refresh; `Reject` opens `role="dialog"` accessible name
`Reject timesheet entry` with labelled `Rejection reason` and buttons
`Confirm rejection`, `Cancel`; blank/whitespace reason shows an error in
`role="alert"` inside the dialog without closing/calling API; valid reason
closes and updates the row to Rejected with reason visible. `Edit` opens the
same `Edit timesheet entry` dialog (same `Date`/`End date` prefill and overnight
edit support). Button `Add manual entry` opens `role="dialog"` accessible name
`Add manual entry` with labelled selects `Employee`, `Location`, `Area`,
inputs `Date` (date; the local start date), `Start time`, `End date` (date; a
distinct input from `Date`, located by `getByLabel(/^end date$/i)`, defaulting
to the start `Date` for new entries and editable to the next local day for
overnight entries), `End time`, `Unpaid break (minutes)`, `Notes`, and buttons
`Save entry`, `Cancel`. `startedAt` is computed from `Date` + `Start time` and
`endedAt` from `End date` + `End time` in the business timezone; an overnight
entry with next-day `End date` saves and creates a pending manual entry with
`workDate` = start local date, stored overnight timestamps and payable =
duration - breaks. Server validation errors (including same-date `End time <=
Start time` or a zero/sub-minute/break-covered span) show in `role="alert"`
inside the dialog and keep it open writing nothing; valid save closes,
refreshes, and creates a pending manual entry (createdBy = manager). Dialogs
fit inside 390px and 1280px without horizontal overflow, close on
Escape/backdrop with focus restore, and mobile primary controls are `>= 40px`
tall.

### Manual validation (Phase 3 acceptance)

Inherently subjective/manual checks recorded here instead of brittle automated
assertions:

- Visual taste review of the Home clock card (mobile + desktop) and employee/
  manager `/timesheets` (week cards, status pills, variance/late/early
  indicators, edit/reject/manual dialogs) against `deputy_extract_taste/`:
  typography, spacing, colour tokens, no pure-black text/heavy shadows/pill
  primary CTAs, touch sizing.
- Live elapsed timer updates while clocked in (without manual reload) and
  break-state/accumulated-break presentation during a real work session.
- Full fresh-`db:reset` employee + manager walkthrough: scheduled clock-in →
  breaks → notes → clock-out → manager review/edit/manual/approve/reject/bulk/
  reopen → employee edit/resubmit → notifications, on desktop and 390px handset.
- Visual review of the new `End date` control in `Edit timesheet entry` and
  `Add manual entry` at 1280px and 390px: start vs end date clarity, next-day
  prefill for overnight entries, touch sizing, and an overnight create/edit
  walkthrough on a handset.
- Offline banner/online-only messaging and service-worker behavior with real
  network throttling; confirm no queued writes replay after reconnect.

## Phase 2 tasks (completed — verified PASS at ae4d949)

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

## Phase 2 acceptance contract (adopted at /acceptance, 2026-12-24)

These are the exact test-harness interfaces the Phase 2 red acceptance tests in
`tests/acceptance/` and `e2e/` address. They are derived from `SPEC.md` AC-9..AC-18
(plus AC-3/AC-33/AC-35 regression) and P2-T1..P2-T9; P2-T1..P2-T9 must wire the
app to them without changing product scope. Dates (`date`, `work_date`,
`startDate`, `endDate`) are local `Australia/Sydney` calendar dates
`YYYY-MM-DD`; clock times are local 24-hour `HH:MM`; API timestamps are UTC
ISO-8601 dates (`...Z`).

### Schema (migration `002_phase2_rostering`)

`npm run db:reset` on an empty or existing Phase 1 DB must apply
`002_phase2_rostering` (row in `migrations`) and create the following tables
and required columns (extra columns/indexes allowed; snake_case; money in cents,
time in minutes where applicable):

- `shifts`: `id, employee_id` (nullable; NULL = unassigned/open), `location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status, created_at, updated_at`. `status` is `draft|published`. Open shifts are published rows with `employee_id IS NULL`.
- `open_shift_requests`: `id, shift_id, employee_id, status, created_at, updated_at`; `status` is `pending|approved|not_selected|withdrawn`.
- `availability_weekly`: `id, employee_id, weekday, available, start_time, end_time, created_at, updated_at`; `weekday` is lowercase `monday..sunday`, `available` boolean/integer, optional same-day `start_time`/`end_time` `HH:MM`.
- `availability_date_blocks`: `id, employee_id, date, created_at`.
- `leave_requests`: `id, employee_id, type, start_date, end_date, reason, status, manager_note, decided_by, decided_at, created_at, updated_at`; `type` is `annual|sick|unpaid`, `status` is `pending|approved|declined|cancelled`; inclusive whole-day date ranges.
- `shift_offers`: `id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id, note, status, accepted_by, accepted_at, manager_note, decided_by, decided_at, created_at, updated_at`; `target_type` is `location|employee`; `status` is `pending|accepted|withdrawn|approved|declined`.
- `shift_swaps`: `id, requester_shift_id, target_shift_id, requester_id, target_employee_id, note, status, accepted_at, manager_note, decided_by, decided_at, created_at, updated_at`; `status` is `pending|accepted|declined|withdrawn|approved`.
- `notifications`: `id, user_id, type, title, body, entity_type, entity_id, read_at, created_at`; per-user rows, `read_at` nullable.
- `timesheet_entries` (Phase 2 minimal linked-timesheet hook for AC-10; Phase 3 may add nullable/defaulted columns, these columns must remain insertable with only `employee_id, shift_id, created_at`): `id, employee_id, shift_id, created_at`.
- Accepted leave/availability hard/soft rules: approved leave covering a shift's `work_date` makes assignment a hard conflict (`409`); overlap with another non-deleted shift of the same employee is a hard conflict (`409`). Availability mismatch or a date-specific block is a non-blocking warning (`warnings` arrays); with no saved weekly rules an employee is available all day.

### Pure domain helpers (P2-T1)

`src/lib/rostering.ts` must exist and export these pure functions (no DB/React
imports), exercised by `tests/acceptance/ac-11-domain.test.mjs`:

- `localToUtc(date, time, timezone = "Australia/Sydney"): string` → ISO UTC string for a local date/time, correct on both DST boundaries; `utcToLocal(iso, timezone = "Australia/Sydney"): { date, time }`.
- `weekBounds(date, weekStart = "monday"): { startDate, endDate, days }` → the Monday–Sunday dates of the week containing `date`, DST-safe.
- `shiftDurationMinutes(startTime, endTime, breakMinutes): number` → net payable minutes (`end - start - break`), `endTime < startTime` means next day; equal times are invalid.
- `validateShiftTiming({ date, startTime, endTime, breakMinutes, timezone = "Australia/Sydney" }): { ok: boolean, errors: string[], durationMinutes?: number, startAt?: string, endAt?: string }` → rejects equal times, `breakMinutes < 0`, `breakMinutes >= span` (span = end-start, max 24h) and cross-midnight end normalization; `startAt`/`endAt` use DST-aware UTC conversion.
- `intervalsOverlap(aStart, aEnd, bStart, bEnd): boolean` → half-open interval overlap (touching endpoints do not overlap; ISO strings and/or Date accepted).
- `leaveDaysInclusive(startDate, endDate): number` → inclusive whole-day count.

### HTTP/API contract

All endpoints below require the Phase 1 session cookie and return the Phase 1
consistent `{ error: string }` JSON errors (400/401/403/404/409, no leaks).
Unauthenticated requests return `401` JSON; manager-only mutations return
`403` JSON to employees without changing data; own-resource violations return
`403` (or `404` where noted) without changing data. Every mutation is
validated server-side all-or-nothing; multi-row operations (open-shift
assignment, offer/swap approval, leave approve/cancel) run in transactions.
Unknown/nonexistent location/area/employee IDs in payloads → `400`.

**Shift JSON** used throughout: `{ id, employeeId: number|null, employeeName:
string|null, locationId, locationName, areaId, areaName, areaColour, date:
"YYYY-MM-DD", startTime: "HH:MM", endTime: "HH:MM", breakMinutes, notes, status:
"draft"|"published", isOpen: boolean (employeeId null AND published), startAt,
endAt (UTC ISO), durationMinutes (net = span - break), warnings: [{ code:
"availability"|"unavailable_date", message: string }], offerPending?: boolean,
swapPending?: boolean }`. `durationMinutes`/startAt/endAt/warnings are computed
server-side; cross-midnight is `endTime < startTime`. Equal start/end is `400`.

- `GET /api/schedule?weekStart=YYYY-MM-DD&locationId=<id>&employeeId=<id>&areaId=<id>&q=<text>` (any signed-in user). `weekStart` defaults to the current Monday in `Australia/Sydney`; must be a Monday date or `400`. Managers receive all matching shifts (draft + published, open included); employees receive **only published** shifts (never drafts) for the published team Week-by-Area view. Response `200 { weekStart, weekEnd, locationId, shifts: Shift[], openShifts: Shift[] (published, employeeId null subset), leave: [{ id, employeeId, employeeName, type, startDate, endDate, status }] (approved leave overlapping the week for included employees), unavailable: [{ employeeId, date, source: "date_block"|"weekly_unavailable" }] }`. Optional filters narrow `shifts`; `locationId` omitted returns all locations. Drafts never appear for employees in any response or page.
- `GET /api/calendar?weekStart=YYYY-MM-DD` (signed-in user; always the caller). Employee `employeeId` query is ignored or `403`, never another employee. Response `200 { weekStart, weekEnd, shifts: Shift[] (own published only, with offerPending/swapPending), totals: { shiftCount, totalMinutes, totalHours }, leave: [{ id, type, startDate, endDate, status }] (own approved leave overlapping the week), unavailable: [{ date, source }], openShifts: Shift[] (published open shifts at caller's primary location in the week) }`.
- `POST /api/shifts` (manager-only) body `{ employeeId?: number|null, locationId, areaId, date, startTime, endTime, breakMinutes?, notes?, status?: "draft"|"published" }` (defaults `breakMinutes: 0, notes: "", status: "draft"`). Validates timing/ranges and hard conflicts; `201 { shift, warnings }`. Overlap → `409` with `error` matching `/overlap|conflict/i`; approved leave date → `409` with `error` matching `/leave/i`; availability mismatch saves with `warnings` entries (and shift.warnings). `employeeId: null` or omitted is unassigned; with `status: "published"` it is an open shift. Employee callers → `403`.
- `GET /api/shifts/[id]` (auth): managers see any; employees get published shifts only (draft or missing → `404`). Response `200 { shift, warnings }`.
- `PATCH /api/shifts/[id]` (manager-only) accepts any of the create fields; re-validates timing/conflicts/leave and returns `200 { shift, warnings }`; all-or-nothing; allows changing assignment/status/details. Updates to a published assigned shift create a `shift_changed` notification for the assigned employee.
- `POST /api/shifts/[id]/duplicate` (manager-only) optional body `{ date?, startTime?, endTime?, employeeId?, status? }`; copies the shift with overrides, defaulting to `status: "draft"`; validates timing and AC-11 hard conflicts exactly like create/save for the resulting assigned employee and slot (including overlap against the source shift when the copy remains assigned to the same employee in an overlapping slot, and approved-leave rejection). A conflict returns `409 { error }` matching `/overlap|conflict/i` or `/leave/i` with no new row created and the source unchanged; availability mismatches succeed with a non-blocking `warnings` array (and `shift.warnings`). An explicit `status: "published"` copy is also conflict-validated. A successful duplicate to a non-conflicting slot via `date`/`startTime`/`endTime`/`employeeId` overrides, or an open/unassigned copy, returns `201 { shift, warnings }` with default status `draft` unless overridden.
- `DELETE /api/shifts/[id]` (manager-only) `200/204`; deletes a shift without linked timesheet. Any shift (draft or published) with any linked `timesheet_entries` row → `409` JSON `{ error }` and no deletion, so unpublish/PATCH-to-draft cannot bypass the guard and linked timesheet rows are never cascade-deleted. Unpublish or PATCH-to-draft on a shift with linked `timesheet_entries` may be allowed or rejected with `409`, but a subsequent `DELETE` must still return `409` and preserve both the shift and its linked timesheet row in all cases. Deleting a published assigned shift creates a `shift_cancelled` notification for the employee. `404` unknown.
- `POST /api/shifts/[id]/publish` / `POST /api/shifts/[id]/unpublish` (manager-only) → `200 { shift, warnings }` (publish re-checks hard conflicts; publish notifies assigned employee `shift_published`).
- `POST /api/shifts/publish-all` (manager-only) body `{ weekStart, locationId? }` → validates every draft in that week/location against existing non-draft shifts and pairwise against the other drafts in the batch (excluding only the draft being validated itself), including timing, active employee, overlap and approved-leave checks. If any draft conflicts, fails all-or-nothing with `409 { error }` matching `/overlap|conflict/i` or `/leave/i` and changes no shift status (all drafts remain `draft`; no `shift_published` notifications created/sent). On success publishes all batch drafts, notifies each assigned employee `shift_published`, and returns `200 { published: number, shifts: Shift[], warnings?: [] }`.
- `GET /api/open-shifts?locationId=&weekStart=` (auth) → `200 { openShifts: Shift[], myRequests: [{ id, shiftId, status }] }`. Employees only see published open shifts at their `primary_location_id` (other-location open shifts are never returned; direct request on another location → `403`); managers see all matching, filtered by optional `locationId`/`weekStart`. Drafts are never open shifts.
- `POST /api/open-shifts/[id]/requests` (employee/own) → `201 { request: { id, shiftId, employeeId, status: "pending", createdAt } }`; duplicate pending request or shift not open → `409`; inactive user or wrong location → `403`; manager role → `403`.
- `GET /api/open-shifts/[id]/requests` (manager-only) → `200 { requests: [{ id, shiftId, employeeId, employeeName, status, createdAt }] }`. Employees → `403`.
- `POST /api/open-shifts/[id]/assign` (manager-only) body `{ employeeId }` or `{ requestId }` → assigns the shift (published, assigned) to that active employee; if a request is approved/employee had a pending request, mark it `approved`, mark all other pending requests for the shift `not_selected`; re-run AC-11 conflicts (`409` overlap/leave error, no shift/request changes, nothing partial); availability warnings allowed. `200 { shift, warnings, requests }`. Notifications: assigned employee `shift_assigned`, other pending requesters `open_shift_not_selected`. Inactive employee → `400/409`, unknown shift/request → `404`, request not pending/not for shift → `409`.
- Availability:
  - `GET /api/availability?employeeId=<id>` (auth): employee gets own only (foreign `employeeId` → `403`); manager must pass `employeeId` (missing `400`, unknown `404`). `200 { employeeId, weekly: [{ weekday, available, startTime, endTime }] (all 7 weekdays, defaults available:true, null times), dateBlocks: [{ id, date }] }`.
  - `PUT /api/availability/weekly` (own only) body `{ weekly: [7 entries] }` (exactly one per weekday, lowercase; unknown/duplicate/missing → `400`; `available` boolean; if available: either both `startTime`/`endTime` null/omitted = all day, or both valid `HH:MM` with `startTime < endTime`; only one provided → `400`; if unavailable: times must be null/omitted → else `400`). Foreign `employeeId` → `403`. Replaces own weekly rules atomically; `200 { employeeId, weekly, dateBlocks }`.
  - `POST /api/availability/date-blocks` (own) body `{ date }` → `201 { dateBlock: { id, date } }`; duplicate date for same employee → `409`; foreign `employeeId` → `403`.
  - `DELETE /api/availability/date-blocks/[id]` (owner only) → `200/204`; foreign owner → `403`; unknown → `404`.
- Leave:
  - Leave request JSON: `{ id, employeeId, employeeName, type: "annual"|"sick"|"unpaid", startDate, endDate, days, reason, status: "pending"|"approved"|"declined"|"cancelled", managerNote, decidedBy, decidedAt, createdAt }`. Display labels: Annual, Sick/Personal (stored `sick`), Unpaid.
  - `GET /api/leave?employeeId=&status=` (auth): employee own only (foreign `employeeId` → `403`) `{ balances: { annualLeaveDays, sickLeaveDays }, requests: LeaveRequest[] }` newest first; manager with `employeeId` gets that employee's balances/requests, manager without gets `{ requests: LeaveRequest[] }` across all employees (`employeeName` included); optional `status` filter.
  - `POST /api/leave` (own; body must not name another employee) body `{ type, startDate, endDate, reason }` → `201 { request, balances? }`; validates enum/dates/`endDate >= startDate`/non-empty reason/foreign employee `403`; overlapping pending or approved request for same employee → `409` `/overlap/i`; creation does not deduct balances or reject for insufficient balance (approval does).
  - `POST /api/leave/[id]/approve` (manager-only) body `{ note? }` → `200 { request, balances }`; only `pending` (`409` otherwise); rejects `409` if overlapping another pending/approved request for the employee (excluding itself; `/overlap/i`) or if Annual/Sick balance < inclusive `days` (`/balance|insufficient/i`), changing nothing; on success sets `approved`, `managerNote`, `decidedBy`, `decidedAt`, deducts `days` from annual or sick balance (Unpaid never deducts), notifies employee `leave_approved`.
  - `POST /api/leave/[id]/decline` (manager-only) body `{ note? }`; only pending; sets `declined` with note/metadata, no deduction, notifies employee `leave_declined`; `200 { request, balances }`.
  - `POST /api/leave/[id]/cancel` (owner only) allowed for `pending` or `approved` (declined/cancelled → `409`, non-owner → `403`); sets `cancelled`; if the request was approved Annual/Sick, restores `days` to the balance; `200 { request, balances }`.
- Shift offers:
  - Offer JSON `{ id, shiftId, originalEmployeeId, targetType: "location"|"employee", targetEmployeeId, targetLocationId, note, status, acceptedBy, acceptedAt, managerNote, decidedBy, decidedAt, createdAt, shift?: Shift, canAccept?: boolean }`. For non-manager (employee) responses, when the offer's shift is not published (draft), `shift` is omitted entirely so no draft shift fields/notes are exposed, `canAccept` is `false`, and the participant offer row remains in the list with its safe metadata. Manager responses retain the offer row and `shift` object with draft details/notes unchanged.
  - `POST /api/shift-offers` (employee/own) body `{ shiftId, targetType, targetEmployeeId?, note? }` → `201 { offer }`; shift must be caller's own published shift (other owner → `403`, draft/unpublished/inactive → `409`); `targetType: "employee"` requires an active coworker != self (`400`/`404`), `"location"` omits `targetEmployeeId` and targets the shift's location; duplicate pending/accepted offer on same shift → `409`; notifies named target, or active location coworkers excluding the offerer, with type `offer_received`. Shift stays with original employee.
  - `GET /api/shift-offers?status=` (auth): manager all; employee offers they created or are eligible for (`canAccept` true only for eligible active non-offerers on pending offers whose shift is still published; location eligibility = caller's `primary_location_id` equals `targetLocationId`, named = caller is `targetEmployeeId`); `200 { offers: Offer[] }`. Non-manager responses mask draft shifts per the Offer JSON rule above; manager views remain intact.
  - `POST /api/shift-offers/[id]/accept` (eligible employee only; `403` otherwise) pending → `accepted` with `acceptedBy/acceptedAt`; `409` if not pending or if the shift is no longer published/available (no state change); shift still original employee; notifies original employee `offer_accepted`; `200 { offer }`.
  - `POST /api/shift-offers/[id]/withdraw` (offerer/original employee only; `403` otherwise) pending → `withdrawn` (`409` otherwise); `200 { offer }`.
  - `POST /api/shift-offers/[id]/approve` (manager-only) accepted only (`409` otherwise) body `{ note? }`; re-runs AC-11 hard conflict checks for `acceptedBy` on the shift excluding itself (overlap and approved leave → `409` with no shift/offer changes; availability warnings allowed), verifies original ownership/published/active; atomically sets shift `employee_id` to `acceptedBy`, offer `approved` with manager metadata; notifies original employee `offer_approved` and new assignee `shift_assigned`; `200 { offer, shift, warnings }`.
  - `POST /api/shift-offers/[id]/decline` (manager-only) accepted only, body `{ note? }`; sets `declined` with note/metadata, shift unchanged; notifies original employee `offer_declined`; `200 { offer }`.
- Shift swaps:
  - Swap JSON `{ id, requesterShiftId, targetShiftId, requesterId, targetEmployeeId, note, status, acceptedAt, managerNote, decidedBy, decidedAt, createdAt, requesterShift?: Shift, targetShift?: Shift, canAccept?: boolean, canWithdraw?: boolean }`. For non-manager (employee) responses, omit `requesterShift` and/or `targetShift` individually whenever that shift is not published (draft), never exposing draft shift fields/notes; set `canAccept` to `false` whenever either involved shift is not published; the participant swap row remains in the list with safe metadata. Manager responses retain both shift objects with draft details/notes unchanged.
  - `POST /api/shift-swaps` (employee/own requester shift) body `{ requesterShiftId, targetShiftId, note? }` → `201 { swap }`; both shifts published, distinct; requester owns requester shift (`403` otherwise); target shift belongs to another active employee (same single business; inactive → `409`, draft → `409`, same shift → `400`); duplicate active (pending/accepted) swap on either shift → `409`; shifts unchanged; notifies target employee `swap_requested`.
  - `GET /api/shift-swaps?status=` (auth): manager all; employee where requester or target is caller; includes both shift objects and `canAccept` (caller is target, pending, and both shifts still published) / `canWithdraw` (caller is requester and pending|accepted); `200 { swaps: Swap[] }`. Non-manager responses mask draft shifts per the Swap JSON rule above; manager views remain intact.
  - `POST /api/shift-swaps/[id]/accept` (target employee only; `403` otherwise) pending and both shifts still published → `accepted` with `acceptedAt`; `409` otherwise (including not pending or either shift unpublished/draft, with no state change); shifts unchanged; notifies requester `swap_accepted`; `200 { swap }`.
  - `POST /api/shift-swaps/[id]/decline`: target employee on pending → `declined` (notifies requester `swap_declined`); manager on accepted → `declined` with `managerNote/decidedBy/decidedAt` (body `{ note? }`; notifies both `swap_declined`); manager on pending → `409`; non-target/non-manager employee → `403`; returns `200 { swap }`.
  - `POST /api/shift-swaps/[id]/withdraw` (requester only; `403` otherwise) pending|accepted → `withdrawn` (`409` otherwise); shifts unchanged; notifies target `swap_withdrawn`; `200 { swap }`.
  - `POST /api/shift-swaps/[id]/approve` (manager-only) accepted only (`409` otherwise) body `{ note? }`; verifies both shifts are still published and owned by requester/target and both users active; runs AC-11 hard conflict checks for target employee receiving requester shift and requester receiving target shift against all other non-deleted shifts (excluding the two swapped shifts) and approved leave on the respective dates; any overlap/leave conflict → `409` with **no partial change** (both shifts keep original employees, swap stays accepted); availability warnings allowed; on success atomically exchanges the two shifts' `employee_id`, sets swap `approved` with manager metadata, notifies both users `swap_approved`; `200 { swap, shifts: [Shift, Shift], warnings }`.
- Notifications:
  - `GET /api/notifications?unread=true` (auth) → own rows only newest first (`created_at DESC, id DESC`): `200 { notifications: [{ id, type, title, body, entityType, entityId, readAt, createdAt }], unreadCount }`. Never returns another user's rows.
  - `GET /api/notifications/unread-count` (auth) → `200 { unreadCount }`.
  - `POST /api/notifications/[id]/read` (owner only; other user's id → `404`/`403`, no change) sets `read_at` if null (idempotent) → `200 { notification, unreadCount }`.
  - `POST /api/notifications/read-all` (auth) marks all own unread read → `200 { unreadCount: 0 }`.
  - Notification types generated: `shift_published`, `shift_assigned`, `shift_changed`, `shift_cancelled`, `open_shift_not_selected`, `leave_approved`, `leave_declined`, `offer_received`, `offer_accepted`, `offer_approved`, `offer_declined`, `swap_requested`, `swap_accepted`, `swap_declined`, `swap_withdrawn`, `swap_approved`. `title`/`body` are non-empty human-readable strings; `entityType`/`entityId` identify the related shift/leave/offer/swap when applicable.

### UI, responsive and accessibility contract (AC-9..AC-18, AC-35)

All authenticated pages keep the Phase 1 shell (h1, nav, focus-visible, no
overflow at 1280px/390px, touch targets ≥40px on mobile). New routes
`/availability`, `/leave` and `/notifications` are server-protected and load
for their permitted roles. The Account menu exposes `Leave` (`/leave`) and
`Availability` (`/availability`) links for both roles.

- **Manager `/schedule`:** `h1` includes `Schedule`. Accepts optional query params `weekStart=YYYY-MM-DD` (Monday) and `locationId=<id>`; navigation controls are buttons with accessible names `Previous week`, `Next week`, `Today` and update the URL/displayed week. Toolbar `[data-testid="schedule-toolbar"]` contains a labelled `Location` select (seeded locations), a labelled `Search employees` input (typing narrows visible shift blocks to matching employees; clearing restores), button `Add shift`, and button `Publish all drafts`. Legend `[data-testid="schedule-legend"]` has items `[data-testid="legend-item"][data-key="empty|published|draft|open|warning|leave|unavailable"]` with visible labels `Empty`, `Published`, `Draft`, `Open`, `Warning`, `Leave`, `Unavailable` and numeric `data-count` attributes (counts for the viewed week; warning count reflects shifts with AC-11 warnings).
  - Desktop: `[data-testid="week-grid"]` visible with seven `[data-testid="day-column"]` elements carrying `data-date="YYYY-MM-DD"` for Mon–Sun and weekday labels; one `[data-testid="area-band"][data-area-id=<id>]` per seeded area with its name and colour pill, with matching shift blocks nested inside the area band. Shift blocks `[data-testid="shift-block"]` carry `data-shift-id`, `data-date`, `data-status` (`draft|published`), `data-open` (`true|false`), `data-employee-id` (if assigned), `data-warning` (`true|false`), show employee name or `Open`, time range and area/location; warning shifts show a visible/text `Warning` marker `[data-testid="shift-warning"]`. Approved leave markers `[data-testid="leave-marker"]` and unavailable markers `[data-testid="unavailable-marker"]` render in the relevant day/employee context with `data-date` (and `data-employee-id`).
  - `Open shifts` section `[data-testid="open-shifts"]` lists viewed-week open shifts as `[data-testid="open-shift"][data-shift-id]` with date/time/area/location, `[data-testid="open-shift-requests"]` rows `[data-testid="open-shift-request"][data-request-id][data-status]` with requester name and button `Approve`, plus direct-assign select labelled `Assign employee` and button `Assign`.
  - Dialog: `Add shift` opens a `role="dialog"` accessible name `Add shift` (edit: `Edit shift`) with labelled controls `Employee` (select; includes option `Open (unassigned)`), `Location`, `Area`, `Date`, `Start time`, `End time`, `Unpaid break (minutes)`, `Notes`, `Status` (Draft/Published), buttons `Save shift`, `Cancel`; edit dialogs also expose `Duplicate`, `Delete`, and `Publish` (when draft) or `Unpublish` (when published). A shift block exposes an `Edit` button to open the edit dialog. Server/validation errors render in a `role="alert"` region inside the dialog (e.g. overlap/conflict, leave, break/timing) and keep the dialog open; Escape and clicking the backdrop/overlay outside the dialog close the dialog and return focus to the trigger, while clicking inside the dialog (including its heading/controls) must not close it. Saving a valid draft and reloading preserves it (same week/location). `Publish all drafts` publishes the viewed week's drafts when all drafts are conflict-free; conflicting overlapping drafts fail all-or-nothing with an in-page error and leave statuses draft. Availability-warning saves still succeed, showing the warning marker on the block/legend.
  - Mobile (390px): `[data-testid="mobile-schedule"]` visible with `[data-testid="mobile-week-strip"]` containing seven selectable day chips `[data-testid="mobile-day-chip"][data-date]` and `[data-testid="mobile-day-list"]` containing `[data-testid="mobile-shift"][data-shift-id]` for the selected day; buttons `Previous day`, `Next day`, `Today`; `Add shift` reachable; no horizontal overflow; dialog usable within viewport.
- **Employee `/schedule`:** read-only published team Week-by-Area view: `[data-testid="week-grid"]` and published `[data-testid="shift-block"]` only (never drafts); no `Add shift`, `Edit`, `Publish all drafts` or shift dialog controls.
- **Employee `/calendar`:** `h1` includes `Calendar`; accepts `weekStart` (Monday) query param; desktop buttons `Previous week`, `Next week`, `Today`. Totals `[data-testid="calendar-totals"]` show `{n} shift(s) · {hours.toFixed(1)} hours` (e.g. `2 shifts · 11.5 hours`). Desktop `[data-testid="calendar-week"]` has seven `[data-testid="calendar-day"][data-date]` columns and shift cards `[data-testid="calendar-shift"][data-shift-id][data-date][data-status]` showing formatted time range (e.g. `9:00 am – 5:00 pm`), area, location, `Break: {n} min`, `Duration: {h} h`, status text `Published`, plus `Offer pending` / `Swap pending` when pending (and `data-offer-pending`/`data-swap-pending`). Only the employee's own published shifts appear (no drafts, no coworkers). Own published shift cards expose buttons `Offer shift`, `Request swap`, and when pending `Withdraw offer` / `Withdraw swap`. Approved leave markers `[data-testid="leave-marker"]` and unavailable markers `[data-testid="unavailable-marker"][data-date]` render on the calendar. Sections `[data-testid="incoming-offers"]` (cards `[data-testid="incoming-offer"][data-offer-id]` with shift/offerer info and button `Accept offer`) and `[data-testid="incoming-swaps"]` (cards `[data-testid="incoming-swap"][data-swap-id]` with both slot summaries and buttons `Accept swap`, `Decline swap`). Offers/swaps involving any unpublished/draft shift must not render draft shift details/notes or actionable `Accept offer`/`Accept swap` controls for employees (matching the API masking rule above).
  - `Open shifts` section `[data-testid="open-shifts"]` lists published open shifts at the caller's primary location for the week as cards `[data-testid="open-shift-card"][data-shift-id]` with date/time/area/location and button `Request shift`; after a request is submitted the card shows a visible `Requested` state (pending requests cannot be duplicated from the UI).
  - Offer dialog accessible name `Offer shift`: labelled `Offer to` select (options `Whole location` and each active coworker name excluding self), `Note`, buttons `Send offer`, `Cancel`.
  - Swap dialog accessible name `Request swap`: own shift summary, labelled `Swap with` select of other active employees' published shifts in the viewed week (option labels include coworker name/date/time), `Note`, buttons `Send swap request`, `Cancel`.
  - Mobile (390px): `[data-testid="calendar-mobile"]` visible with `[data-testid="calendar-week-strip"]` chips `[data-testid="calendar-day-chip"][data-date]` and `[data-testid="calendar-day-list"]` showing the selected day's shift cards; no horizontal overflow.
- **Employee Home:** employee `/home` has an `Upcoming shifts` section `[data-testid="upcoming-shifts"]` listing future/current published shifts for the signed-in employee as `[data-testid="upcoming-shift"][data-shift-id]` (date, start–end, area, location); drafts never appear.
- **Availability `/availability`:** `h1` includes `Availability`. Weekly section `[data-testid="weekly-availability"]` has for each weekday a checkbox labelled `Available on {Weekday}` and time inputs labelled `{Weekday} start` / `{Weekday} end`, button `Save availability`. Date blocks section `[data-testid="date-blocks"]` has input `Unavailable date` and button `Add unavailable date`; entries `[data-testid="unavailable-date"][data-date]` with button `Remove`. Values persist after reload; no overflow at 1280/390.
- **Leave `/leave`:** `h1` includes `Leave`.
  - Employee: balances `[data-testid="annual-balance"]` and `[data-testid="sick-balance"]` show `{n} days`; request form labels `Leave type` (options displayed `Annual`, `Sick/Personal`, `Unpaid`), `Start date`, `End date`, `Reason`, button `Request leave`; errors in `role="alert"`; history `[data-testid="leave-history"]` rows `[data-testid="leave-request"][data-leave-id][data-status]` showing type, dates, days, reason, status label and manager note when present; pending or approved rows expose button `Cancel` (applies to own only).
  - Manager: rows `[data-testid="leave-request"][data-leave-id][data-status]` for all employees (name included); pending rows have labelled `Manager note` input and buttons `Approve`, `Decline`; decisions update row status and persist across reload.
- **Manager review queue on `/schedule`:** section `[data-testid="review-queue"]` under an `Offers and swaps` heading lists accepted offers/swaps awaiting manager decision as `[data-testid="review-item"][data-kind="offer|swap"][data-id]` with button `Review`. Offer review dialog accessible name `Review shift offer`: shift/employees/note details, labelled `Manager note`, buttons `Approve`, `Decline`, `Close`. Swap review dialog accessible name `Review shift swap`: `[data-testid="requester-slot"]` and `[data-testid="target-slot"]` each comparing employee/date/time/area/location, labelled `Manager note`, buttons `Approve`, `Decline`, `Close`. Decision closes dialog and refreshes data; approval conflicts render in `role="alert"` inside the dialog with no shift changes. Dialogs close on Escape and fit inside 390px without horizontal overflow.
- **Notifications shell/UI:** Header notifications control:
  - Desktop (≥768px): button accessible name `Notifications` (`aria-haspopup="dialog"`) with unread badge `[data-testid="notification-badge"]` showing the unread count when >0 (hidden/removed at 0). Clicking opens `role="dialog"` accessible name `Notifications` (`[data-testid="notifications-popover"]`) with items `[data-testid="notification-item"][data-notification-id]` newest first, each showing title/body and `<time datetime="ISO">` timestamp. Opening moves keyboard focus into the popover/dialog (the dialog itself or its first focusable control); while open `Tab`/`Shift+Tab` keep focus contained within the popover (never background controls); Escape closes the popover and restores focus to the `Notifications` bell trigger. Opening marks all own notifications read (API read-all), updates or hides the badge, and stays read after reload.
  - Mobile (390px): header `Notifications` link/control with badge navigates to `/notifications`; `/notifications` has `h1` `Notifications` and `[data-testid="notifications-list"]` with the same newest-first items and timestamps, empty state `No notifications`. Opening the page marks own notifications read, badge updates and persists after reload; no horizontal overflow; another user's notifications never appear.

### Manual validation (Phase 2 acceptance)

Inherently subjective/manual checks recorded here instead of brittle automated
assertions:

- Desktop Week-by-Area schedule and mobile schedule/day-list visual review
  against `deputy_extract_taste/desktop/taste/index.html` and
  `deputy_extract_taste/mobile/index.html`: area bands/colour pills, mint
  shift blocks, semantic borders, legend, legend/status text, spacing, no
  pure-black text/heavy shadows/pill primary CTAs.
- Handset (390px) manager schedule/week view, shift dialog, calendar day list,
  availability, leave, offer/swap dialogs and notification list: touch target
  sizing, no horizontal overflow, keyboard Escape/focus behavior.
- Fresh `npm run db:reset` manager + employee walkthrough: build/publish week,
  calendar, open-shift request/approval, availability/date block, leave
  request/approval/balance restore, offer and swap approvals with notifications;
  confirm drafts remain invisible to employees and users never see another
  user's notifications.
- DST-boundary manual sanity check around `Australia/Sydney` clock changes
  (shift local times and week navigation display correctly).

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

### Phase 2 — Rostering, availability, leave, offers/swaps and schedule notifications (VERIFIED PASS)

- **Verified commit:** `ae4d949706b5a4fe37be60a3d4ceebdac39f4f16` on
  `factory/phase-2-rostering` (implementation `a45e0a8`, acceptance
  correction `4618aff`, fix round 1 `7050024` → `ae4d949`).
- **Independent Verifier evidence:** `.pipeline/verify-ae4d949.md` (round 2) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 6 advisories. Round 1 at
  `a45e0a8` was `FAIL` with 4 gaps (`.pipeline/verify-a45e0a8.md`); all 4
  resolved and verified. Commands passed: `npm run db:reset`, `npm run gate`
  (19/19 unit tests, 40-route build), `npm run test:e2e` (71/71 Chromium),
  `git diff --check`.
- **ACs verified:** AC-9, AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16,
  AC-17, AC-18 + regression AC-1..AC-8, AC-33, AC-34, AC-35 new-screen quality.
- **Tasks complete:** P2-T1, P2-T2, P2-T3, P2-T4, P2-T5, P2-T6, P2-T7, P2-T8,
  P2-T9 (verified through RYA-32 → RYA-33 → RYA-34 → RYA-35 → RYA-36 → RYA-37).
- **Verify ⇄ fix rounds used:** 1 of max 3 (round 1 failed; round 2 passed).
- **Non-blocking advisories carried forward:** assigned-shift UI Duplicate
  button surfaces AC-11 same-slot overlap (open shifts duplicate; API overrides
  supported) — consider pre-populated add-shift UX; manual subjective taste
  review remains manual.

### Phase 3 — Time tracking and timesheets (VERIFIED PASS)

- **Verified commit:** `60eaaf0d0dce6718e431341d550450911b402267` on
  `factory/phase-3-timesheets` (implementation `95afc56`, acceptance
  correction `faae7ee`, fix round 1 `2c052d8` → `60eaaf0`).
- **Independent Verifier evidence:** `.pipeline/verify-60eaaf0.md` (round 2) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 6 advisories. Round 1 at
  `95afc56` was `FAIL` with 2 gaps (`.pipeline/verify-95afc56.md`): sub-minute
  clock-out bypassed payable > 0 validation via a forced 60s/min-1 patch, and
  overnight entries could not be edited/created via the UI dialogs; both fixed
  and verified resolved. Commands passed: `npm run db:reset`, `npm run gate`
  (26/26 unit tests, 48-route build), `npm run test:e2e` (93/93 Chromium),
  `git diff --check`.
- **ACs verified:** AC-19, AC-20, AC-21, AC-22, AC-23 + regression AC-1..AC-18,
  AC-33, AC-34, AC-35 new-screen quality.
- **Tasks complete:** P3-T1, P3-T2, P3-T3, P3-T4, P3-T5 (verified through
  RYA-38 → RYA-39 → RYA-40 → RYA-41 → RYA-42 → RYA-43).
- **Verify ⇄ fix rounds used:** 1 of max 3 (round 1 failed; round 2 passed).
- **Non-blocking advisories carried forward:** ClockCard clock-skew cosmetic
  local display; live elapsed/break ticking remains action/reload-driven;
  empty-body clock-out JSON parsing contract; Phase 2 legacy null-timing
  entries not timing-PATCHable; active clock session with shift deletion
  `ON DELETE SET NULL` worth revisiting with Phase 4 locks; single-process
  clock-out race guard noted; manual subjective taste review remains manual.

### Phase 4 — Australia payroll-ready payroll (VERIFIED PASS)

- **Verified commit:** `d72d051667280d52e078f28329e38353f4658bb5` on
  `factory/phase-4-payroll` (implementation `e9104d5` → `d73ecaf` → `afdfc3a`
  with docs `24c786b`, acceptance `225e6ea`, Board-authorized acceptance
  correction `d72d051`).
- **Independent Verifier evidence:** `.pipeline/verify-d72d051.md` (round 1) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 5 advisories. Commands
  passed: `npm run db:reset`, `npm run gate` (32/32 unit tests, 52-route
  build), `npm run test:e2e` (105/105 Chromium), `git diff --check`;
  independent pure-engine, migration-upgrade and store/finalise/CSV/lock probes
  passed. Acceptance correction `d72d051` (three spec-correct test fixes, no
  production change) was audited and confirmed intact.
- **ACs verified:** AC-24, AC-25, AC-26, AC-27, AC-28 + regression AC-1..AC-23,
  AC-33, AC-34, AC-35 new-screen quality.
- **Tasks complete:** P4-T1, P4-T2, P4-T3, P4-T4, P4-T5 (verified through
  RYA-44 → RYA-45 → RYA-46).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** manual subjective taste/print/
  CSV-spreadsheet review remains manual; `getPeriodDays` relies on API date
  validation; adjustments-only employees may appear in drafts with zero
  minutes; settings/holiday edits apply on next Recalculate/refetch;
  PAYG/superannuation remain estimates only.

### Phase 5 — Team messaging, news feed, offline PWA, dashboard and accessibility polish (VERIFIED PASS)

- **Verified commit:** `f78f9a8abbc7c885415f1f02976720cdf81bae45` on
  `factory/phase-5-team-offline-polish` (acceptance `64fc1cb`, implementation
  `aa728e2` → `d4317f4` → `4c84cea` → `46aec80` → `f78f9a8`).
- **Independent Verifier evidence:** `.pipeline/verify-f78f9a8.md` (round 1) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 4 advisories. Commands
  passed: `npm run db:reset`, `npm run gate` (39/39 unit tests, 56-route
  build), `npm run test:e2e` (121/121 Chromium), `git diff --check`;
  independent API probe (99 assertions), production-build offline browser
  probe (32 assertions) and Phase 4 → Phase 5 upgrade probe passed (Phase 1–4
  tables/seed preserved).
- **ACs verified:** AC-29, AC-30, AC-31, AC-32, AC-35 + regression AC-1..AC-28,
  AC-33, AC-34.
- **Tasks complete:** P5-T1, P5-T2, P5-T3, P5-T4, P5-T5 (verified through
  RYA-47 → RYA-48 → RYA-49).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** manual subjective visual/taste
  review of `/team` and `/home` remains manual; installed-PWA handset
  walkthrough and human keyboard-only walkthrough remain manual; messaging is
  not real-time (refresh on navigation/action); simultaneous duplicate channel
  create race could surface a generic 500 rather than 409; service-worker
  cacheable responses arriving before the user-set hook are held in memory and
  flushed when it arrives (no mutation queue exists).

### Phase 7 — Cloudflare Workers + D1 hosting, clean production bootstrap and automated deployment (VERIFIED PASS)

- **Verified commit:** `0d8b0020f3cdab2bebe52462ec8d1acc3ab2418a` on
  `factory/phase-7-cloudflare-hosting` (planning `9e60778`, acceptance
  `5141e0d`, implementation `f751292`, AC-36 fixture correction `d61fdd8`,
  fix round 1 `137a451` → `0d8b002`).
- **Independent Verifier evidence:** `.pipeline/verify-0d8b002.md` (round 2) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 5 advisories. Round 1 at
  `d61fdd8` was `FAIL` with 2 gaps (`.pipeline/verify-d61fdd8.md`): deploy
  preflight rejected the app as ISR without a cache adapter (blocking,
  AC-37/AC-39) and remote D1 `batch` was sequential/non-atomic (material,
  AC-36). Both were fixed in `137a451`/`0d8b002` and independently confirmed
  resolved with fresh probes. Commands passed: `npm run db:reset`,
  `npm run gate` (60/60 Node tests, 60-test suite incl. 21 Phase 7 tests,
  lint/typecheck/Next build), `npm run test:e2e` (126/126 Chromium incl.
  `e2e/30-phase7-health.spec.ts`), `npm run build:worker`, `npm run
  test:worker` (5/5 incl. local Worker preview + D1 restart persistence),
  credential-free `npx @vinext/cloudflare deploy --skip-build --dry-run`
  (`ISR: none`, exit 0), `git diff --check`.
- **ACs verified:** AC-36, AC-37, AC-38, AC-39 + regression AC-1..AC-35.
- **Tasks complete:** P7-T1, P7-T2, P7-T3, P7-T4, P7-T5 (verified through
  RYA-53/56 → RYA-54/57 → RYA-55/58; round-2 PASS).
- **Verify ⇄ fix rounds used:** 1 of max 3 (round 1 failed; round 2 passed).
- **Non-blocking advisories carried forward:** `js-yaml` is present
  transitively but not declared directly in `package.json` devDependencies;
  migration-application logic duplicated between `scripts/d1-migrate.ts` and
  `src/lib/schema.ts`; `worker.config.json` copy-order race in `vite.config.ts`
  (deploy/preview use `.cloudflare/output/v1`, unaffected); single-query remote
  D1 paths rely on HTTP/envelope success checks while batch checks per-entry
  `success:false`; `vite.config.ts` strips `node:fs` imports post-build rather
  than failing on unexpected Node-only imports.
- **Release completion (2026-12-26):**
  - **PR-readiness:** Independent Verifier PASS at `eaecb86`
    (`.pipeline/pr-readiness-eaecb86.md`, 0 findings).
  - **Provisioning:** Workers Free Worker `digipark` + fresh D1 `harbourline`
    (binding `DB`); remote migrations `001_phase1_foundation` …
    `005_phase5_team` applied; one-time private manager bootstrap
    `manager01@digipark.com.au` (user id 1; only account, 0 demo users,
    business `Kestrel Pavilion`, no demo seed). GitHub Actions secrets
    `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` and variable
    `CLOUDFLARE_WORKERS_SUBDOMAIN=digipark` set (no values recorded).
  - **Release-hardening fix round:** first auto-deploy (`eaecb86`, run
    `51797623560`) deployed the Worker but the immediate live smoke hit a
    propagation 404, and live `/login` still rendered the static demo-credential
    hint. RYA-60 implemented bounded fail-closed retry in `scripts/smoke-live.ts`
    and gated the hint to non-production in `src/app/login/page.tsx` at
    `2d9fe72`; RYA-61 independently verified PASS (`.pipeline/verify-2d9fe72.md`,
    0 open findings; `npm run gate` 60/60, `test:e2e` 127/127,
    `test:worker` 5/5, credential-free deploy dry-run `ISR: none`).
  - **Final deploy:** `2d9fe72` merged fast-forward into `main` and pushed;
    GitHub Actions run `51800729538` green — gate PASS, remote D1 migrations
    PASS, Worker build/deploy `digipark` PASS, live `smoke:live` PASS.
  - **Live post-deploy verification at `https://digipark.digipark.workers.dev`:**
    `/api/health` 200 exact `{"status":"ok","database":"ok"}` with
    `cache-control: no-store`; `/login` 200 HTML containing `harbourline` and
    zero occurrences of `demo1234`/`maya@kestrel.test`/`owen@kestrel.test`/
    `Demo workspace`/`hl-login-hint`; unauthenticated `/home` 307 → `/login`;
    `/manifest.webmanifest`, `/sw.js`, icon-192/512 → 200; manager login 200,
    wrong password 401, `/api/staff` 200 returning only the single manager,
    profile PATCH persisted across a fresh request and restored, logout 200 then
    `/api/staff` 401. Rollback/rotation steps are documented in
    `docs/CLOUDFLARE_DEPLOYMENT.md`.
  - **Remaining human follow-up:** manual handset/desktop smoke of login and PWA
    install on the live URL (subjective/device check).
  - Board deploy authority (2026-12-25, `ANSWERS.md` Q-011): push + auto-deploy
    after independent verifier PASS via GitHub Actions; other release actions
    keep explicit gates. No secrets were recorded in comments or repo files.

### Phase 8 — Employee Home clock card refinement (VERIFIED PASS)

- **Verified commit:** `8a99565598c918c7d4a9a28a33994ce8406e6687` on
  `factory/phase-8-home-clock-card` (planning `bd4d9c4`, acceptance `e1c6a91`,
  implementation `8a99565`).
- **Independent Verifier evidence:** `.pipeline/verify-8a99565.md` (round 1) —
  Verdict `PASS`, 0 blocking gaps, 0 open findings, 3 advisories. Commands
  passed: `npm run db:reset`, `npm run gate` (lint/typecheck, 60/60 Node tests,
  Next build), `npm run test:e2e` (133/133 Chromium incl. all 6 new Phase 8
  AC-40/AC-41 tests and updated specs), targeted Phase 8 Playwright run
  (23/23), `git diff --check`, hygiene/skip-only scans.
- **ACs verified:** AC-40, AC-41 + regression AC-1..AC-39.
- **Tasks complete:** P8-T1, P8-T2, P8-T3 (verified through RYA-63 → RYA-64 →
  RYA-65).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** employee mobile heading remains
  hidden by pre-existing Phase 6 CSS rule (accessible names retained); manual
  subjective visual review and real-handset screen-reader checks remain manual;
  pre-existing `next build` Turbopack dynamic-filesystem tracing warnings in
  `src/lib/schema.ts` unchanged.
- **Board decisions applied (`ANSWERS.md` Q-012):** scheduled-today shows only
  role/position + time interval with existing `Clock in`; multiple shifts use
  earliest-starting published shift; `No scheduled shifts` above
  `Start unscheduled shift`, form revealed on tap only when no shift today;
  all clock-notes UI removed from employee card with backend notes APIs and
  manager legacy card unchanged; scope employee Home mobile + desktop.
- **Release completed 2026-12-26:** `035b0e5` (docs PASS record) merged
  fast-forward into `main` and pushed; GitHub Actions run `51860618677` green —
  gate PASS, remote D1 migrations PASS (no schema changes), Worker
  build/deploy `digipark` PASS, live `smoke:live` PASS. Live post-deploy
  verification at `https://digipark.digipark.workers.dev`: `/api/health` 200
  exact `{"status":"ok","database":"ok"}` with `cache-control: no-store`;
  `/login` 200 HTML containing `harbourline` with zero demo-credential hint
  matches; unauthenticated `/home` 307 → `/login`; manifest/service worker and
  `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-512.png`
  all 200; served Phase 8 client chunk
  `/_next/static/chunks/CD0FWM5-.js` 200 and contains `No scheduled shifts`
  and `Start unscheduled shift`. Remaining human follow-up: manual
  handset/desktop visual review (subjective/device check).

### Phase 9 — Manager mobile Deputy shell, Home and shared tabs (VERIFIED PASS)

- **Verified commit:** `c1f00fe2dc9ac88c60f735fe6b8e433a768aee93` on
  `factory/phase-9-manager-mobile-shell` (planning `20da034`, acceptance red
  tests + contract `401928a`, implementation `27443c5`, test-only corrections
  `43f7817` and `ea1f902`, fix round 1 `c1f00fe`).
- **Independent Verifier evidence:** `.pipeline/verify-c1f00fe.md` (verify
  round 2) — Verdict `PASS`, 0 blocking gaps, 0 open findings, advisories A3/A4
  non-blocking. Commands passed at exact HEAD: `npm run db:reset`, `npm run
  gate` (lint, typecheck, 60/60 Node tests, Next build), `npm run test:e2e`
  (144/144 Chromium incl. 11 new Phase 9 AC-42..AC-44/AC-46 tests and updated
  `06`/`09`/`18`/`31` specs), targeted Phase 9 Playwright spec (11/11),
  `git diff --check` (worktree and delivery range `20da034..HEAD`), hygiene and
  skip/only scans, independent 23/23 Playwright probe at 390×844 and 1280×800.
- **ACs verified:** AC-42, AC-43, AC-44 + cumulative AC-46 and regression
  AC-1..AC-41 (desktop manager and employee flows preserved; no
  server/API/schema/seed/RBAC changes).
- **Tasks complete:** P9-T1, P9-T2, P9-T3, P9-T4 (verified through RYA-67 →
  RYA-68/RYA-70 → RYA-69 FAIL → RYA-71 → RYA-72 → RYA-73 PASS).
- **Verify ⇄ fix rounds used:** 1 of max 3. Round 1 (`43f7817`) FAIL with F1
  (manager mobile `/availability` topbar `Add availability` inert) and
  advisories A1/A2; fix round 1 (`c1f00fe`) wired the `harbourline:availability-add`
  listener in `AvailabilityClient` to scroll/focus the labelled
  `Unavailable date` field, removed the `ShiftDialog` EOF blank line, and
  restored employee mobile shift Back to `/home`; acceptance correction
  `ea1f902` strengthened the test to click the action.
- **Board decisions applied (`ANSWERS.md` Q-013):** manager mobile only at
  ≤767px; manager mobile Home gets the same simplified note-free clock card as
  employees while desktop manager keeps the legacy card; 4-tab floating pill
  (Home, Team, Schedule, Timesheets) with Preferences, Payroll, Staff,
  Settings, Leave, Availability, Calendar and Log out in the manager account
  drawer; all manager routes to Deputy style across Phases 9–10; same dark
  mode / device timezone / Snow / Lights preferences store.
- **Non-blocking advisories carried forward:** A3 — manager mobile Schedule
  day view appends an extra "Other days this week" section; A4 — shared
  component side effects (employee unscheduled CTA hides after reveal, active
  user DM labels use full names, shift full date comma); manual handset visual
  review remains a human follow-up.
- **Release completed 2026-12-27:** verified HEAD plus docs PASS record
  `61c4580` merged fast-forward into `main` and pushed; GitHub Actions run
  `51953541798` green — gate PASS, remote D1 migrations PASS (no schema
  changes), Worker build/deploy `digipark` PASS, deploy `smoke check digipark`
  PASS, standalone `WORKER_URL=https://digipark.digipark.workers.dev npm run
  smoke:live` PASS. Live post-deploy verification: `/api/health` 200
  `{"status":"ok","database":"ok"}` with `cache-control: no-store`; `/login`
  200 `Sign in · harbourline`; unauthenticated `/home` 307 → `/login`;
  `/manifest.webmanifest`, `/sw.js` and icon assets 200. Remaining human
  follow-up: authenticated manager-mobile handset/desktop visual smoke (private
  production manager credentials are not exposed to agent runtime beyond the
  password env) and manual subjective visual review.

### Phase 10 — Manager mobile management routes and regression (VERIFIED PASS)

- **Verified commit:** `e4bf96b99ea248de674d424ec31179b34167beb8` on
  `factory/phase-10-manager-mobile-admin` (base Phase 9 released `main`
  `ae274d5`; acceptance contract + red tests `ed8151a`, implementation
  `79437a5`, authorized super arithmetic correction `e4bf96b`).
- **Independent Verifier evidence:** `.pipeline/verify-e4bf96b.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material findings, 0 open findings,
  3 non-blocking advisories A1–A3. Commands passed at exact HEAD: `npm run
  db:reset`, `npm run gate` (lint, typecheck, 60/60 Node tests, Next build),
  targeted `e2e/33-phase10-manager-mobile-admin.spec.ts` (12/12), `npm run
  test:e2e` (156/156 Chromium incl. AC-45/AC-46, Phase 7–9 specs and
  employee/desktop/API/RBAC regressions), `git diff --check` (worktree and
  delivery range `ae274d5..HEAD`), CSS mobile-scope scan, skip/only/hygiene
  scans, independent probes at 390×844 and 1280×800.
- **ACs verified:** AC-45 across all 11 manager mobile route groups
  (`/payroll`, `/payroll/payslips/[id]`, `/staff`, `/settings`, `/leave`,
  `/availability`, `/calendar`, `/notifications`, `/profile`, `/upcoming`,
  `/available`) and cumulative AC-46 (desktop manager unchanged, employee
  mobile/desktop unchanged, RBAC unchanged, no server/API/schema/seed/RBAC
  changes, test integrity). Delivers the employee/manager UI/UX parity
  requested in RYA-66 together with Phase 9 (AC-42..AC-44).
- **Tasks complete:** P10-T1, P10-T2, P10-T3, P10-T4 (verified through RYA-74
  → RYA-75 → RYA-76 PASS).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed). During
  implementation the acceptance contract's super expectation at 11.5% was
  corrected from `2880` to `2760` cents in `e4bf96b` (test/contract only;
  production super formula untouched), authorized by the Board via interaction
  `111614fd-9567-41ec-b96b-fc35c6ca4786`.
- **Non-blocking advisories carried forward:** A1 — shared `dep-card` class
  changes employee mobile notification card visual geometry (functionality/E2E
  unchanged); A2 — new save/status messages are also visible on desktop
  manager pages (additive feedback, no desktop behavior regression); A3 —
  `deputy-calendar`/`deputy-notifications`/`deputy-profile` hooks exist for
  all roles/viewports as inert attributes. Manual handset visual review,
  dark/festive/screen-reader checks and desktop visual/print comparison remain
  human follow-ups.
- **Release completed 2026-12-27:** verified HEAD plus docs PASS record
  `293e3c4` merged fast-forward into `main` and pushed; GitHub Actions run
  `51969303773` green — gate PASS, remote D1 migrations PASS (no schema
  changes), Worker build/deploy `digipark` PASS, deploy `smoke check digipark`
  PASS, standalone `WORKER_URL=https://digipark.digipark.workers.dev npm run
  smoke:live` PASS. Live post-deploy verification: `/api/health` 200
  `{"status":"ok","database":"ok"}` with `cache-control: no-store`; `/login`
  200 `Sign in · harbourline`; unauthenticated `/home` 307 → `/login`;
  `/manifest.webmanifest`, `/sw.js` and icon assets 200. Remaining human
  follow-up: authenticated manager-mobile handset/desktop visual smoke and
  manual subjective visual review across all AC-45 routes.

## RYA-78 account onboarding and profile-change decisions (Board answers, 2026-12-27)

Board answers from Paperclip interaction `91643816-76db-4226-b3b3-a5ead65b1c0d`
on RYA-78 (recorded in `ANSWERS.md` Q-014). Before any docs/code were written,
the Factory Lead inspected live D1 `harbourline` read-only and found 2 users
(`manager01@digipark.com.au`, `ryan@digipark.com.au`) plus 10 sessions.

1. **Account list (`table_complete`):** only the 24 names in the issue table —
   5 `Group admin` → Manager (DigiPark, Elizabeth Petrova, Jing, Mark,
   Vincent) and 19 Employee. No `Archived` rows; no other names.
2. **Existing production rows (`reuse_rename_manager`):** reuse both rows —
   manager01 becomes DigiPark with email `digipark@digipark.com.au`; keep
   `ryan@digipark.com.au` as RYAN; reset both passwords and revoke their old
   sessions; create the remaining 22 accounts (24 users total).
3. **Initial emails (`firstname_lower`):** lowercase first name under
   `@digipark.com.au` (all 24 first names unique).
4. **Initial password (`exact_Demo1234`):** exact `Demo1234` (capital D) for
   all 24 listed accounts, salted scrypt in D1, no forced change. Supersedes
   the earlier no-demo-password production rule for these named accounts;
   production still never runs demo seed/lowercase `demo1234` seed accounts.
5. **Future Staff default (`same_as_chosen`):** normal Staff creation / Add
   staff also defaults new accounts to exact `Demo1234`. Local seeded demo
   accounts keep lowercase `demo1234`.
6. **Change confirmation (`inapp_dialog_current_password`):** email and
   password changes require current password + explicit in-app confirmation
   dialog; no email-verification link/email delivery added. Sign-in email
   edits only the local part before fixed `@digipark.com.au` (valid,
   case-insensitively unique, stored lowercase).
7. **Session invalidation (`all_sessions`):** successful email or password
   change revokes every active session on all devices, clears cookie,
   redirects to `/login`, and requires signing in again with new details.
8. **Name fields (`first_remaining_last_blank`):** first word = First name,
   remaining words = Last name, Preferred = first word (or single name);
   single-word names get blank Last name; UI must render/save them cleanly.
9. **Profile defaults (`safe_placeholders`):** new managers Full-time,
   Kestrel Pavilion, Floor Lead, 0 cents/hr, 20 annual/10 sick leave; new
   employees Casual, Kestrel Pavilion, Reception, 0 cents/hr, 0/0 leave;
   start date 2026-12-27 for new accounts. Reused manager01 keeps its existing
   employment fields (start 2026-12-25); existing ryan@ profile preserved.

## Phase 11 tasks (verified PASS at 0341502 — pending Board release gate)

Phase 11 implements AC-47–AC-50 on branch
`factory/phase-11-account-onboarding-profile-changes` from `main` `f7748c4` +
the RYA-78 planning commit. Keep all AC-1–AC-46 behavior/tests green after
updating superseded assertions. Acceptance Engineer adds the Phase 11
acceptance contract (pinned selectors/testids, exact API schemas/statuses,
test inventory and updated superseded assertions) before implementation.

### P11-T1 Self-service sign-in email and password changes with confirmation and global sign-out (AC-47)

- `ProfileClient.tsx`: add clear "Change sign-in email" section (editable
  local part with fixed visible `@digipark.com.au` suffix/explanation) and
  keep "Change password"; both require current password; add explicit in-app
  confirmation dialogs for each action; Cancel must make no request/mutation;
  Confirm calls the API; on success redirect browser to `/login`; surface
  validation/network/error messages with `role="alert"`; preserve existing
  preferred name/phone save + mobile Deputy styling and ≥40px targets/no
  overflow at 390×844.
- APIs/store: add `POST /api/profile/email` (`{ currentPassword, email }`
  only; auth own-account only; current-password verification; strict
  `@digipark.com.au` domain after trim/lowercase with valid local part;
  case-insensitive uniqueness 409; unknown fields/invalid 400; no secret
  leaks). Update `POST /api/profile/password` validation/error hygiene as
  needed. On success atomically update credential + revoke all active sessions
  for that user; clear `harbourline_session` cookie in response; return
  success; old email/password fails login, new succeeds; other device cookies
  401/redirect; preferred name/phone PATCH stays non-signing-out.
- Tests: API + UI coverage for confirm/cancel, wrong current password,
  invalid/external/duplicate email, password length/errors, current+other
  device sessions invalidated, cookie cleared, redirect to `/login`, re-login
  with new email/password, and non-auth profile edits not signing out.

### P11-T2 Staff default password `Demo1234` and blank-last-name support (AC-48)

- `src/lib/store.ts`: `DEFAULT_STAFF_PASSWORD = "Demo1234"` exact (seed
  `SEED_PASSWORD`/`demo1234` stays lowercase and unchanged).
- Staff APIs (`src/app/api/staff/route.ts`, `[id]/route.ts`): accept blank or
  omitted `lastName` as `""` while keeping non-empty `firstName`, duplicate
  email/validation/RBAC rules; update `StaffClient.tsx` forms/display/search/
  deactivate prompts and `ProfileClient.tsx` "Your details" to trim names
  cleanly with no stray spaces; check shared name displays (schedule,
  timesheets, team, notifications) use `.trim()`/clean joins.
- Tests: newly created staff logs in with `Demo1234` (not lowercase
  `demo1234`); blank last name create/edit/profile/staff display succeeds and
  renders cleanly (`Elle`, `DigiPark`, `RYAN` examples); invalid fields/RBAC
  unchanged; update superseded default-password and blank-last-name tests.

### P11-T3 Production D1 24-account provisioning module/CLI and tests (AC-49)

- Add `src/lib/provision-staff.ts` with the exact RYA-78 24-account manifest
  (emails firstname@digipark.com.au, names split first/remaining/blank,
  preferred, role 5 managers/19 employees, profile defaults, password
  `Demo1234` hashed per account) and atomic provisioning function using the
  async SQL layer; preflight validates baseline Kestrel Pavilion business/
  locations/areas and expected existing `manager01@`/`ryan@` rows; reuses
  manager01 as DigiPark (`digipark@`, profile DigiPark, keep existing
  employment fields) and ryan@ as RYAN (keep profile), creates the other 22,
  revokes existing sessions; single atomic batch rollback on failure; refuses
  re-runs/conflicting target emails without changing rows; never runs seed or
  prints plaintext/hashes/tokens/credentials.
- Add `scripts/provision-staff.ts` + npm script
  `provision:staff: tsx scripts/provision-staff.ts` supporting exactly one of
  `--local` / `--remote`; local uses `withLocalD1Database`, remote uses
  `withRemoteD1Database` and requires `CLOUDFLARE_API_TOKEN` +
  `CLOUDFLARE_ACCOUNT_ID`; print only a safe summary (emails/user ids/role
  counts), never secrets/plaintext password/hash.
- Acceptance tests: manifest exactness (24 rows, 5 managers, roles/emails/
  names/splits/preferred/profiles/defaults), simulated production baseline
  provision => exact 24 users/24 profiles/password verifies with `Demo1234`,
  old `manager01@` gone, sessions revoked, second run refuses with zero row
  changes (including after simulated password/email change), conflicting
  pre-existing target email fails atomically, CLI secret-free output, remote
  missing env fails closed; test uses local adapter/isolated state, no live
  credentials needed.

### P11-T4 Phase 11 acceptance, verification, release, remote provisioning and docs (AC-50)

- Acceptance Engineer: add Phase 11 acceptance contract + new Node
  acceptance tests for AC-47–AC-49 helpers/provisioning/docs and new
  Playwright spec (e.g. `e2e/34-phase11-account-security.spec.ts`) covering
  AC-47/AC-48 across desktop and mobile; update superseded assertions in
  `e2e/03-staff.spec.ts`, `e2e/33-phase10-manager-mobile-admin.spec.ts`
  (AC-45 profile case), `e2e/25-team-messaging.spec.ts` and docs-policy tests
  (`tests/acceptance/ac-38-bootstrap-health.test.mjs`,
  `tests/acceptance/ac-39-cicd.test.mjs`) without weakening coverage; commit
  `test(acceptance): red tests for phase 11 account onboarding and profile changes`
  on the Phase 11 branch.
- Implementer: implement P11-T1..P11-T3 to green, update `README.md`,
  `docs/CLOUDFLARE_DEPLOYMENT.md` (one-time remote provisioning runbook,
  atomic/refusal/secret rules, Board-approved `Demo1234` exception while
  production never runs seed/lowercase `demo1234` demo accounts),
  `AGENTS.md`/commands as needed; run `npm run db:reset`, `npm run gate`,
  `npm run test:e2e`, `npm run build:worker`, `git diff --check`; commit
  locally (no push/deploy).
- Independent Verifier: grade exact committed Phase 11 HEAD read-only against
  AC-47–AC-50 + cumulative regression; write immutable
  `.pipeline/verify-<short-sha>.md`; on PASS run assessment-only
  PR-readiness and record verdict.
- Factory Lead: on PASS, mark tasks/roadmap complete from verified evidence,
  merge/push verified HEAD to `main` under Board-approved pipeline, watch
  GitHub Actions deploy run (gate → remote D1 migrations → Worker
  build/deploy `digipark` → `smoke:live`); then run remote provisioning
  `CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... npm run provision:staff -- --remote`
  (credentials supplied via env only; never logged/committed), verify D1
  read-only (exact 24 accounts/roles/names/profiles/active; old email gone;
  old sessions invalid), verify live `https://digipark.digipark.workers.dev`
  health/login/PWA and representative manager `digipark@digipark.com.au` +
  employee `elle@digipark.com.au` login with `Demo1234`; record
  evidence in TASKS.md and pipeline state. Report manual visual/handset review
  as follow-up if needed.

## Phase 11 acceptance contract (adopted at /acceptance, 2026-12-27)

Phase 11 (RYA-79 → RYA-80 → RYA-81; parent RYA-78) encodes AC-47–AC-50 on
branch `factory/phase-11-account-onboarding-profile-changes` from planning
HEAD `6aabf52`. `src/**` remains at `6aabf52` in this acceptance commit; no
production feature code is implemented by acceptance. All Phase 1–10 schema,
seed, APIs, backend behavior, tests and E2E coverage remain unchanged unless
explicitly superseded below for AC-47/AC-48/AC-50. No internal component/prop
API beyond the pinned behavior, accessible roles/names/labels, test hooks and
helper interfaces below is prescribed.

### AC-47 contract — confirmed self-service email/password changes

**Profile API (`src/app/api/profile/email/route.ts`,
`src/app/api/profile/password/route.ts`, `src/app/api/profile/route.ts`,
`src/lib/profile-security.ts`).**

- `src/lib/profile-security.ts` exports:
  - `PROFILE_EMAIL_DOMAIN = "digipark.com.au"`;
  - `normalizeProfileEmail(value: unknown): string` — trims and lowercases;
    requires a string whose full form is <=254 chars, local part length 1–64
    matching `^[a-z0-9]+(?:[._-][a-z0-9]+)*$` (no leading/trailing/consecutive
    separators, no spaces/`@`), and domain exactly `@digipark.com.au`
    (case-insensitive). Any invalid/missing value throws `ApiError(400,
    "Email must be a valid @digipark.com.au address")`. Errors never include
    hashes, tokens or plaintext passwords.
  - `changeProfilePassword(db, userId, currentPassword, newPassword): Promise<void>`
    and `changeProfileEmail(db, userId, currentPassword, email): Promise<{ email: string }>`
    using the portable async `SqlDatabase` (`db.prepare`, one atomic
    `db.batch([...])`; no `node:sqlite`/`node:fs`, no `./db`/`./seed`, no
    console logging, no hardcoded secrets).
  - Current-password semantics: missing/empty/non-string `currentPassword`
    → 400 `currentPassword is required`; missing/empty/non-string
    `newPassword` → 400 `newPassword is required`; `newPassword.length < 8` →
    400 `New password must be at least 8 characters`; unknown user → 404
    `Profile not found`; wrong current password → 400
    `Current password is incorrect` (verified against the stored salted
    scrypt hash via `verifyPassword`). Rejected requests make no writes and
    revoke no sessions.
  - Email semantics after current-password verification and normalization:
    address equal (case-insensitively) to the user's current email → 400
    `New email must be different from your current email`; another user with
    the same address case-insensitively → 409 `This email is already in use`;
    success stores trimmed lowercase, returns `{ email }`, and changes no
    password hash.
  - Success for both helpers atomically (single `db.batch`) updates the
    credential (`users.password_hash`/`users.email`, `updated_at`) and sets
    `revoked_at` for every active session row of that user
    (`WHERE user_id = ? AND revoked_at IS NULL`). Other users' rows/sessions
    are untouched. If any batch statement fails, all credential and
    session-revocation changes roll back. Passwords remain
    `scrypt$<32 hex>$<128 hex>` with a fresh per-change salt; no plaintext or
    hash appears in response/errors.
- `POST /api/profile/password` (authenticated own-account only via
  `requireApiUser`; unauthenticated → 401 JSON `{ error }`): accepts exactly
  the JSON object `{ currentPassword, newPassword }`; unknown keys →
  400 `Unexpected field: <key>` (use `rejectUnknownKeys(body,
  ["currentPassword", "newPassword"])`); validation/statuses above; success
  → 200 JSON `{ "ok": true }`, content-type `application/json`, and clears
  the `harbourline_session` cookie using `SESSION_COOKIE` +
  `clearedSessionCookieOptions()` (`harbourline_session=; Max-Age=0; Expires=
  Thu, 01 Jan 1970 00:00:00 GMT; Path=/; HttpOnly; SameSite=Lax`, `Secure`
  in production).
- `POST /api/profile/email` (authenticated own-account only; unauthenticated
  → 401 JSON `{ error }`): accepts exactly `{ currentPassword, email }`;
  unknown keys including `userId`/`id`/`role`/`firstName` → 400 using
  `rejectUnknownKeys(body, ["currentPassword", "email"])`; current-password
  verification and email/status/message rules above; employees and managers
  may change only their own email; success → 200 JSON `{ "ok": true }` and
  clears `harbourline_session` with the same expired cookie attributes. No
  response or error leaks hashes, tokens or plaintext passwords.
- `PATCH /api/profile` remains non-auth: allow-list stays
  `["preferredName", "phone"]`, uses `updateProfileFields`, sends no cookie
  clear, revokes no sessions and keeps existing sessions valid across
  devices. `GET /api/profile`, role/active status/RBAC and login/logout
  behavior are unchanged; old password/old email fail login (401) after a
  change, new password/new email succeed.

**Profile UI (`/profile`, `src/components/ProfileClient.tsx`; desktop
1280×800 and mobile 390×844; existing `[data-testid="deputy-profile"]`
root, headings `Your details` / `Edit profile` / `Change password` and
preferred name/phone flow preserved).**

- New clearly labelled section/heading `Change sign-in email`; form
  `data-testid="profile-email-form"`.
- Email local-part input with visible label `New sign-in email`; initial
  value is the current email's local part only (for `sora@kestrel.test` →
  `sora`; no editable domain). Fixed visible suffix element
  `data-testid="profile-email-domain"` with exact text
  `@digipark.com.au`, plus visible explanation of the fixed domain. Submit
  button accessible name `Change sign-in email`.
- Email section password input visible label `Confirm current password`;
  password section keeps labels `Current password`, `New password` and
  button `Change password`.
- Client-side local-part validation before opening a dialog: blank/invalid
  local part or any pasted full/external address (`someone@example.com`,
  `@`, spaces, leading/trailing/consecutive separators) surfaces a visible
  `role="alert"` matching `/valid.*@digipark\.com\.au|@digipark\.com\.au/i`,
  opens no dialog and sends no `POST /api/profile/email`; valid local parts
  (letters/digits/`.`/`_`/`-`, including uppercase) proceed and the full
  lowercase address is sent server-side.
- Both changes open an explicit in-app confirmation dialog
  (`role="dialog"`, `aria-modal="true"`) with accessible name exactly
  `Change password` or `Change sign-in email` (recognisable by action) and
  visible explanation matching `/all (?:active )?sessions|all sessions|all
  devices|every session|sign out|signed out/i`, with buttons accessible
  names `Cancel` and `Confirm`. `Cancel` closes the dialog, sends no
  mutation request and leaves credentials/sessions unchanged.
- `Confirm` sends the corresponding POST. Errors surface a visible
  `role="alert"` with server error copy: wrong current password matches
  `/incorrect|current password/i`; duplicate email matches
  `/already|in use|exists/i`; invalid/domain matches
  `/valid|@digipark\.com\.au/i`; short password matches `/at least 8/i`.
  Errors do not sign the user out or change credentials.
- Success clears the session cookie, redirects the browser to `/login`, and
  the old password/old email fail sign-in while the new password/new email
  succeed. Previously issued sessions in the current browser and a second
  browser context/API session are invalidated (401/redirect to `/login`).
- No email-verification link or delivery is added. Mobile inputs/buttons/
  dialog buttons are >=40px high; dialogs fit within 390px; keyboard usable;
  no horizontal overflow at 390×844 or 1280×800.
- Local seeded accounts (`maya@kestrel.test`, `sora@kestrel.test`, etc.)
  keep signing in with lowercase `demo1234`.

### AC-48 contract — Staff default `Demo1234` and blank/single-word last names

- `src/lib/store.ts` exports `DEFAULT_STAFF_PASSWORD = "Demo1234"` exact
  (capital D) and hashes each created account with a per-user random salted
  scrypt hash. `src/lib/seed.ts` keeps `SEED_PASSWORD = "demo1234"` and all
  9 seeded demo accounts verify only lowercase `demo1234` (not `Demo1234`).
  Newly created staff accounts sign in with `Demo1234` and reject
  `demo1234`; no response/log exposes the plaintext or hash.
- `src/lib/names.ts` exports `formatPersonName(firstName, lastName)` returning
  trimmed names joined by a single space when both exist (e.g.
  `("Elle","")` → `Elle`, `("DigiPark","")` → `DigiPark`, `("RYAN","")` →
  `RYAN`, `("Ryan","Liang")` → `Ryan Liang`,
  `("Aneeza","Jhulia Sanchez Gutierrez")` →
  `Aneeza Jhulia Sanchez Gutierrez`, whitespace-only last name trimmed).
- `ProfileClient.tsx` exposes the displayed `Your details` name as
  `[data-testid="profile-display-name"]` with exact trimmed text and uses
  `formatPersonName`. `StaffClient.tsx` exposes the displayed name in both
  desktop table rows and mobile `staff-card`s as `[data-testid="staff-name"]`
  with exact trimmed text, uses `formatPersonName` for display/search and the
  deactivate prompt, whose exact message for a single-word account is
  `Deactivate Elle? They will no longer be able to sign in.` (no stray space
  before `?`). `ManagerTimesheetsClient.tsx` and shared schedule/timesheet/
  team/notification/payroll displays trim names cleanly (existing trimmed
  helpers remain).
- Staff APIs (`POST /api/staff`, `PATCH /api/staff/[id]`): `lastName` is
  optional on create and blank/whitespace/omitted becomes stored `""`; PATCH
  without `lastName` leaves it unchanged and PATCH with blank clears it to
  `""`. Non-empty trimmed `firstName` remains required (blank/whitespace →
  400). Invalid email, duplicate email (case-insensitive → 409), invalid
  enum/date/ids/negative/fractional fields, unknown fields and last-active-
  manager protection remain 400/409; employees receive 403 for staff
  mutations; existing store `createStaffRecord`/`updateStaffRecord`/
  `updateProfileFields` behavior is preserved and `updateProfileFields` does
  not revoke sessions.
- Add staff UI (desktop and mobile 390px) creates `Elle` with blank/empty last
  name in one save; edit form shows last name `""` and saves without a last
  name; Staff table/cards and search display `Elle`, `DigiPark`, `RYAN`
  cleanly with exact trimmed text; mobile `staff-card`/Deputy cards fit 390px
  with no horizontal overflow and >=40px labelled controls (`First name`,
  `Last name`, `Search staff`, `Add staff`, `Edit`, `Save`); `/profile`
  `Your details` displays single-word names cleanly; new staff signs in with
  `Demo1234` while seed `owen@kestrel.test` still signs in with lowercase
  `demo1234`.

### AC-49 contract — deterministic 24-account provisioning module/CLI

- `package.json` script pinned:
  `"provision:staff": "tsx scripts/provision-staff.ts"`.
- `src/lib/provision-staff.ts` exports:
  - `PROVISION_STAFF_PASSWORD = "Demo1234"`;
  - `PROVISION_STAFF_MANIFEST`: array of exactly 24 objects with exact keys
    `{ email, firstName, lastName, preferredName, role, active,
    employmentType, location, area, hourlyRateCents, annualLeaveDays,
    sickLeaveDays, startDate, reuseFromEmail }` (all active `true`; emails
    unique lowercase `firstname@digipark.com.au`; exact names/emails/roles/
    placeholders below);
  - `provisionStaffAccounts(db: SqlDatabase): Promise<{ total: number;
    managers: number; employees: number; created: number; reused: number;
    ...safeSummary }>` returning `{ total: 24, managers: 5, employees: 19,
    created: 22, reused: 2 }` plus only safe summary data (never plaintext
    passwords, hashes, tokens or credentials).
- Exact 24-account manifest (first/last/preferred, role, placeholder
  employment, location, area, hourlyRateCents, annual/sick days, startDate,
  `reuseFromEmail`):

| Email | First | Last | Preferred | Role | Type | Location | Area | Rate | Leave | Start | Reuse from |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `digipark@digipark.com.au` | DigiPark | `""` | DigiPark | manager | full-time | Kestrel Pavilion | Floor Lead | 0 | 20/10 | 2026-12-25 | `manager01@digipark.com.au` |
| `elizabeth@digipark.com.au` | Elizabeth | Petrova | Elizabeth | manager | full-time | Kestrel Pavilion | Floor Lead | 0 | 20/10 | 2026-12-27 | — |
| `jing@digipark.com.au` | Jing | `""` | Jing | manager | full-time | Kestrel Pavilion | Floor Lead | 0 | 20/10 | 2026-12-27 | — |
| `mark@digipark.com.au` | Mark | `""` | Mark | manager | full-time | Kestrel Pavilion | Floor Lead | 0 | 20/10 | 2026-12-27 | — |
| `vincent@digipark.com.au` | Vincent | `""` | Vincent | manager | full-time | Kestrel Pavilion | Floor Lead | 0 | 20/10 | 2026-12-27 | — |
| `aneeza@digipark.com.au` | Aneeza | Jhulia Sanchez Gutierrez | Aneeza | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `ashley@digipark.com.au` | Ashley | Nie | Ashley | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `charleigh@digipark.com.au` | Charleigh | Brennan | Charleigh | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `ching@digipark.com.au` | Ching | Yan Wong | Ching | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `daniel@digipark.com.au` | Daniel | Jessup | Daniel | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `elle@digipark.com.au` | Elle | `""` | Elle | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `gevin@digipark.com.au` | Gevin | Chithiraanjan | Gevin | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `jessica@digipark.com.au` | Jessica | Near | Jessica | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `kashan@digipark.com.au` | Kashan | Ali | Kashan | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `khushi@digipark.com.au` | Khushi | Bhandari | Khushi | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `nina@digipark.com.au` | Nina | Ng | Nina | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `nycie@digipark.com.au` | Nycie | Gracia Dushime | Nycie | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `pau@digipark.com.au` | Pau | Matabang | Pau | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `qingru@digipark.com.au` | Qingru | Xu | Qingru | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `raksha@digipark.com.au` | Raksha | `""` | Raksha | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `rianna@digipark.com.au` | Rianna | Pereira | Rianna | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `ryan@digipark.com.au` | Ryan | Liang | Ryan | employee | casual | Kestrel Pavilion | Reception | 3305 | 0/0 | 2026-12-21 | `ryan@digipark.com.au` |
| `suhaina@digipark.com.au` | Suhaina | `""` | Suhaina | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |
| `zyra@digipark.com.au` | Zyra | `""` | Zyra | employee | casual | Kestrel Pavilion | Reception | 0 | 0/0 | 2026-12-27 | — |

- Preflight (read-only, before any write) fails closed with a clear error and
  zero row changes unless: business is `Kestrel Pavilion`; locations include
  `Kestrel Pavilion` and `North Quay`; areas include `Floor Lead`,
  `Guest Desk`, `Reception`, `Kitchen`; exactly the two expected existing
  users exist: `manager01@digipark.com.au` (manager, active; profile
  employment full-time, Kestrel Pavilion, Floor Lead, 0 cents/hr, 20 annual /
  10 sick, start `2026-12-25`) and `ryan@digipark.com.au` (employee, active;
  first `Ryan`, last `Liang`, preferred `Ryan`, casual, Kestrel Pavilion,
  Reception, 3305 cents/hr, 0/0 leave, start `2026-12-21`). Any missing/
  drifted baseline, extra user, pre-existing target email (including
  `elle@digipark.com.au` or `digipark@digipark.com.au`), or already-
  provisioned/current target state refuses with no writes.
- Provisioning: one atomic `db.batch([...])` over the portable async SQL
  layer: repurpose `manager01@` row into DigiPark (email
  `digipark@digipark.com.au`, first `DigiPark`, last `""`, preferred
  `DigiPark`, role manager, active, new password hash, employment fields
  preserved, sessions revoked); keep `ryan@` row as RYAN (email/profile
  preserved, role employee, active, new password hash, sessions revoked);
  create the remaining 22 users/profiles with lowercase first-name emails,
  split names (single-word blank last), preferred names, exact placeholders
  above, and a distinct per-account salted scrypt hash verifying exact
  `Demo1234` (not `demo1234`); revoke all active sessions for the reused
  users. Final state is exactly 24 users / 24 profiles, 5 managers / 19
  employees, all active, no other/demo/Archived users, no
  `manager01@digipark.com.au`, no unrevoked sessions. A second run (including
  after a later email/password change is simulated) refuses and changes zero
  rows (never resets later changes); a mid-batch constraint failure rolls
  back all users/profiles/sessions writes.
- `scripts/provision-staff.ts` CLI accepts exactly one of `--local` or
  `--remote` (no args, both, or unknown args exit non-zero with usage
  mentioning `--local`/`--remote`); `--local` uses `withLocalD1Database`
  against `HARBOURLINE_WORKER_STATE_DIR`; `--remote` uses
  `withRemoteD1Database` and fails closed (non-zero, no writes) when either
  `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_ACCOUNT_ID` is missing, naming both
  variables. CLI output/summary includes `24` and manager/employee labels but
  never prints `Demo1234`, `demo1234`, `scrypt$`/hashes, `password_hash`/
  `token_hash`, Cloudflare tokens/account IDs or credentials; it never
  imports/runs the demo seed. `src/lib/provision-staff.ts` and the CLI remain
  out of `src/app/**` and `src/lib/db-worker.ts` runtime imports; the module
  contains no `node:sqlite`/`node:fs`/`./db`/`./seed`/`SEED_PASSWORD`/
  `demo1234` references.

### AC-50 contract — documentation, regression and release

- `README.md` must include: `@digipark.com.au`, `Demo1234`, lowercase
  `demo1234` (seeded demo accounts), `provision:staff` and
  `npm run provision:staff -- --remote`; documentation of
  `Change sign-in email` and `Change password` on `/profile` requiring
  current password + an explicit in-app confirmation dialog, fixed
  `@digipark.com.au` domain, all active sessions/all-device sign-out with
  redirect to `/login`, blank last names for single-word names, new Staff
  accounts defaulting to `Demo1234`, and seeded demo accounts keeping
  lowercase `demo1234`. No committed secrets or scrypt hashes.
- `docs/CLOUDFLARE_DEPLOYMENT.md` must document both
  `npm run provision:staff -- --remote` and
  `npm run provision:staff -- --local`, `CLOUDFLARE_API_TOKEN` +
  `CLOUDFLARE_ACCOUNT_ID`, one-time provisioning, atomic batch/rollback,
  second-run/conflict refusal, never printing/logging/committing passwords,
  hashes, tokens or credentials, the Board-approved `Demo1234` exception for
  the 24 named accounts, and preservation of the rules that production never
  runs the demo seed/demo accounts and never contains lowercase `demo1234`
  demo accounts. Existing docs-policy assertions in
  `tests/acceptance/ac-38-bootstrap-health.test.mjs` and
  `tests/acceptance/ac-39-cicd.test.mjs` are updated to require the
  Board-approved exception while keeping both no-demo-seed and
  no-lowercase-`demo1234` production assertions; coverage is not weakened.
- `SPEC.md` contains AC-47–AC-50; `ROADMAP.md` Phase 11; `ANSWERS.md` Q-014;
  `MAP.md` RYA-78/Phase 11; `TASKS.md` Phase 11 plan/contract. No tokens,
  account IDs, credentials or password hashes are committed.

### Superseded assertion changes (no `.skip`/`.only`, coverage preserved)

- `e2e/03-staff.spec.ts`: replaced the superseded `lastName: ""` → 400
  expectation with blank/omitted-last-name create assertions plus
  missing/whitespace `firstName` → 400 cases; API password change now expects
  200 `{ ok: true }`, cleared `harbourline_session` cookie, old session 401,
  old password 401/new password 200; UI password test now goes through the
  `Change password` confirmation dialog, asserts wrong-current alert, valid
  confirm redirects to `/login` with cookie cleared and old/new credential
  behavior, and keeps profile-edit and cleanup coverage.
- `e2e/33-phase10-manager-mobile-admin.spec.ts`: AC-45 profile password case
  now expects the `Change password` confirmation dialog (fits 390px), wrong
  current → 400 alert, valid confirm → 200, redirect `/login`, cleared cookie,
  old password 401/new password 200; status-message assertion replaced by the
  redirect/cookie/session assertions; overflow check remains on `/profile`
  before the password change.
- `e2e/25-team-messaging.spec.ts`: newly created temp staff login uses
  `STAFF_DEFAULT_PASSWORD` (`Demo1234`) instead of seed `SEED_PASSWORD`
  (`demo1234`); seed-account logins stay on `SEED_PASSWORD`.
- `e2e/support/env.ts`: added test constant `STAFF_DEFAULT_PASSWORD =
  "Demo1234"` alongside unchanged `SEED_PASSWORD = "demo1234"`.
- `tests/acceptance/ac-38-bootstrap-health.test.mjs` and
  `tests/acceptance/ac-39-cicd.test.mjs`: docs-policy production assertions
  split to require both no demo seed/demo accounts and no lowercase
  `demo1234`, plus the Board-approved `Demo1234` exception; all other
  bootstrap/health/CICD assertions remain unchanged.

### Test inventory mapped to AC-47–AC-50

**New `tests/acceptance/ac-47-profile-security.test.mjs` (AC-47):**

1. `AC-47: profile routes pin own-account endpoints, field allow-lists, cookie clearing and non-auth profile edits` — route/module existence, exact `rejectUnknownKeys` allow-lists/fields, cookie clearing with `clearedSessionCookieOptions()`, no hash handling in email route, profile PATCH non-auth guard, portable module/no logging/seed.
2. `AC-47: profile email/password helpers validate, update atomically, revoke all sessions and keep other users intact` — `normalizeProfileEmail` valid/invalid/domain/local rules; password current/short/missing/404; hashes/verify old→new; all own sessions revoked, other users untouched; email invalid/unchanged/case-insensitive duplicate 409/success lowercase; old email gone/new works; manager own email; batch trigger failures roll back credential + revocation.

**New `tests/acceptance/ac-48-staff-defaults.test.mjs` (AC-48):**

1. `AC-48: shared person-name helper and display components trim single-word names cleanly` — `formatPersonName` cases, ProfileClient `profile-display-name`/helper, StaffClient `staff-name`/helper/deactivate prompt trim, ManagerTimesheetsClient helper, raw concatenation absent.
2. `AC-48: store default password is exact Demo1234, seed stays demo1234, blank lastName persists and profile edits keep sessions` — `DEFAULT_STAFF_PASSWORD`/`SEED_PASSWORD`, 9 seed hashes verify lowercase only, new staff hashes verify `Demo1234` only with distinct salts/no leak, blank lastName create/update/search, profile edit keeps session active.
3. `AC-48: staff POST/PATCH routes accept blank or omitted lastName while keeping non-empty firstName validation` — route parsing guards for blank/optional lastName and required firstName.

**New `tests/acceptance/ac-49-provision-staff.test.mjs` (AC-49):**

1. `AC-49: provision-staff package script, module manifest, Worker-path isolation and CLI source rules` — npm script pin, exact 24-row manifest equality, Worker/runtime import isolation, portable module/CLI source rules.
2. `AC-49: simulated production baseline provisions exactly 24 active accounts, distinct Demo1234 hashes, revokes sessions and refuses second runs` — result summary, exact 24 users/24 profiles/roles/names/profiles/placeholders, old email gone, 24 distinct scrypt hashes verifying `Demo1234` not `demo1234`, all baseline sessions revoked, safe result, second-run and post-change re-run refusal with zero row changes.
3. `AC-49: preflight rejects drifted baselines and conflicting target emails without any writes` — conflicting target emails, drifted manager start, drifted business, missing area, drifted ryan profile; zero writes each.
4. `AC-49: provisioning uses one atomic batch and rolls back completely on a mid-batch constraint failure` — trigger-induced failure leaves users/profiles/sessions unchanged including manager01 and active sessions.
5. `AC-49: provisioning CLI validates target args, fails closed on remote credentials, is secret-free and provisions isolated local D1` — no/both/unknown args, missing/partial Cloudflare env fail closed, local CLI migrates/baselines, exits 0 with secret-free 24-account summary, verifies 24/24 state and session revocation, second local run refuses.

**New `tests/acceptance/ac-50-docs-release.test.mjs` (AC-50):**

1. `AC-50: README documents profile security changes, fixed domain, blank last names, Demo1234 default and provisioning command` — required tokens/phrases, no hashes/secrets.
2. `AC-50: Cloudflare runbook documents one-time atomic remote provisioning, refusal/secret rules and Board-approved Demo1234 exception` — required commands/env/secret/refusal/exception/no-seed/no-lowercase-`demo1234` assertions.
3. `AC-50: planning documents are consistent and changed docs/tooling contain no committed secrets or hashes` — SPEC/ROADMAP/ANSWERS/MAP/TASKS consistency and no secret/hash literals across docs/provisioning files.

**New `e2e/34-phase11-account-security.spec.ts` (AC-47/AC-48, desktop 1280×800 + mobile 390×844):**

1. `AC-47 API: profile email/password endpoints validate, clear cookies and revoke all sessions atomically` — 401 unauth, allow-lists, wrong/short/missing current/password, non-auth PATCH keeps sessions, password change 200/cookie clear/all sessions revoked/old fails/new succeeds, email invalid/external/unchanged/duplicate 409/unknown/wrong current, lowercase storage, email change all sessions revoked/cookie clear/old fails/new succeeds, manager own email change.
2. `AC-47 UI desktop 1280x800: confirmed password/email change, cancel, alerts and all-session sign-out` — email section/local-part/fixed suffix/labels/dialogs/cancel-no-request/wrong-current alert/password confirm redirect+cookie+relogin/second browser context + API session invalidated/invalid local alert/duplicate alert/valid email confirm redirect+lowercase DB/old fail/new succeed/second context redirect.
3. `AC-47 UI mobile 390x844: confirmed password/email change, dialogs, touch targets and no overflow` — same behavior plus >=40px controls, dialog fit within 390px and no overflow checks.
4. `AC-48 API: blank/omitted last names, Demo1234 new-staff default vs seed demo1234 and retained validation/RBAC` — seed lowercase login works, blank/omitted/whitespace lastName create/patch, new staff `Demo1234` login, response secret-free, firstName/negative/duplicate 409/employee 403 retained, PATCH omit unchanged/blank clears.
5. `AC-48 UI desktop 1280x800: blank last-name create/edit/search/display, trimmed profile name and Demo1234 login` — UI create `Elle` blank last name, `DigiPark` omitted/`RYAN` whitespace API accounts, exact trimmed `staff-name`/`profile-display-name`, search, edit without last name, trimmed deactivate prompt dismiss, new staff login `Demo1234`, no overflow.
6. `AC-48 UI mobile 390x844: blank last-name Deputy cards, touch targets, no overflow and Demo1234 login` — same behavior at 390px with Deputy card fit, >=40px labelled controls and no horizontal overflow.

**Updated coverage (6 files):** `e2e/03-staff.spec.ts`,
`e2e/33-phase10-manager-mobile-admin.spec.ts`,
`e2e/25-team-messaging.spec.ts`, `e2e/support/env.ts`,
`tests/acceptance/ac-38-bootstrap-health.test.mjs`,
`tests/acceptance/ac-39-cicd.test.mjs` as documented above.

**Unchanged regression (must stay green):** all other
`e2e/*.spec.ts`, `tests/acceptance/*.test.mjs`, and `npm run gate`.

### Manual validation (Phase 11 acceptance)

These checks depend on live production/visual judgment and are not encoded as
brittle automated tests; the Independent Verifier/Factory Lead records them
with evidence:

1. **Live remote provisioning after Independent Verifier PASS and approved
   deploy:** with `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` supplied
   only via environment, run `npm run provision:staff -- --remote` once;
   record exit status and secret-free output. Read-only D1 verification
   confirms exactly 24 users/24 profiles (5 managers/19 employees, all
   active), exact emails/names/split names/preferred names/placeholders,
   `manager01@digipark.com.au` gone, `digipark@digipark.com.au` DigiPark and
   `ryan@digipark.com.au` preserved, no extra/demo/Archived accounts, all
   pre-provisioning sessions revoked, and second `--remote` run refused with
   zero row changes. Live sign-in with `Demo1234` succeeds for manager
   `digipark@digipark.com.au` and employee `elle@digipark.com.au` (new
   password required on `/profile` change); live `/api/health`, `/login`,
   PWA manifest/sw/icons and representative `/profile` confirmation/cancel/
   confirm email/password flow checks pass against
   `https://digipark.digipark.workers.dev`.
2. **Production seed exclusion:** confirm production still never runs
   `db:reset`/the demo seed and contains no lowercase `demo1234` demo
   accounts; only the Board-approved 24 named accounts use `Demo1234`.
3. **Handset/visual review at 390x844 and desktop 1280x800:** subjective
   Deputy visual review of `/profile` change-password/change-email sections,
   fixed `@digipark.com.au` suffix, confirmation dialogs, alerts, touch
   targets/no overflow; staff single-word names (`Elle`, `DigiPark`, `RYAN`)
   in Staff directory/cards/search/deactivate prompt and profile Your
   details; keyboard tab order/focus visibility and screen-reader accessible
   names; dark/festive themes unaffected.
4. **Release gate evidence on the exact Phase 11 HEAD:** `npm run db:reset`,
   `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
   `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
   `git diff --check`, GitHub Actions deploy run green (gate → remote D1
   migrations → Worker build/deploy `digipark` → `smoke:live`); acceptance
   phase itself never touches production D1 or commits `.pipeline/`/secrets.

### Phase 11 — Production staff onboarding and confirmed self-service account changes (VERIFIED PASS)

- **Verified commit:** `03415020b5c895d68855107f77e588655b938138` on
  `factory/phase-11-account-onboarding-profile-changes` (base `main`
  `6aabf52`; acceptance contract + red tests `1652466`, implementation
  `f541211`, approved test-only assertion-order correction `0341502`).
- **Independent Verifier evidence:** `.pipeline/verify-0341502.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material findings, 0 open findings,
  4 non-blocking advisories A1–A4. Commands passed at exact HEAD: `npm run
  db:reset`, `npm run lint`, `npm run typecheck`, `npm test` (73/73), `npm
  run build`, `npm run gate` (lint, typecheck, 73/73 Node tests, Next build),
  `npm run build:worker`, targeted Phase 11 Node acceptance set (22/22), `npm
  run test:e2e` (162/162 Chromium incl. Phase 1–10 regressions and 6 new
  `e2e/34` tests), `git diff --check` (worktree and `6aabf52..HEAD`),
  skip/only/hygiene/Worker-isolation scans, and independent manifest/DB/
  provisioning/HTTP/UI/CLI probes.
- **ACs verified:** AC-47 confirmed self-service `/profile` sign-in email and
  password changes with current-password verification, in-app confirmation
  dialogs (Cancel sends no request), fixed `@digipark.com.au` suffix, strict
  validation/uniqueness, atomic credential update + all-session revocation,
  cookie clear and redirect to `/login`; AC-48 `Demo1234` new-Staff default
  (seed `demo1234` unchanged), blank/single-word last names accepted and
  rendered cleanly; AC-49 exact 24-account production provisioning manifest/
  module/CLI with read-only baseline preflight, manager01→digipark@/
  ryan@→RYAN reuse, distinct salted `Demo1234` hashes, atomic batch rollback,
  re-run/conflict refusal, secret-free output and fail-closed remote env
  requirements; AC-50 docs/runbook plus cumulative AC-1..AC-46 regression.
- **Tasks complete:** P11-T1, P11-T2, P11-T3, P11-T4 implementation and
  acceptance/verification portions (verified through RYA-79 → RYA-80 →
  RYA-81 PASS). Release/provisioning portion of P11-T4 remains pending Board
  release gate.
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed). During
  implementation the acceptance contract's `e2e/34` zero-active-session
  assertion ordering was corrected in `0341502` (test-only; 3 lines moved,
  no assertion removed/weakened), authorized by the Board via confirmation
  card `6480f40b-8c2c-4e9c-b942-826ec835a634`.
- **Non-blocking advisories carried forward:** A1 — duplicate same-target CLI
  flags (`--local --local`) accepted by membership check (no safety bypass);
  A2 — email change pre-validates before current-password check and relies
  on a pre-batch uniqueness lookup (race could return 500 instead of 409);
  A3 — Staff directory polls `/api/staff` every 1s while mounted; A4 —
  runbook wording says "existing managers' sessions" rather than "existing
  reused accounts' sessions". Manual handset/desktop visual and
  screen-reader review remain human follow-ups.
- **Release completed 2026-12-28:** verified HEAD `0341502` plus docs PASS
  record `20b2e12` merged fast-forward into `main` and pushed; GitHub Actions
  run `52113420458` green — gate PASS, remote D1 migrations PASS (no schema
  changes), Worker build/deploy `digipark` PASS, deploy `smoke check digipark`
  PASS. One-time production D1 provisioning executed post-deploy:
  `CLOUDFLARE_API_TOKEN` supplied via env only and `CLOUDFLARE_ACCOUNT_ID`
  resolved in-process via the Cloudflare API (neither logged nor committed);
  `npm run provision:staff -- --remote` exit 0 with secret-free summary —
  `Provisioned 24 staff accounts: 5 manager(s), 19 employee(s), 22 created,
  2 reused` (digipark@ id 1 manager, ryan@ id 2 employee, 22 new ids 3–24).
  Baseline read-only probe: 2 users (`manager01@digipark.com.au` manager,
  `ryan@digipark.com.au` employee), 8 active sessions of 10 total, Kestrel
  Pavilion business / 2 locations / 4 areas. Post-provisioning and final
  read-only probes: exactly 24 users / 24 profiles (5 managers / 19
  employees, all active), exact manifest emails/names/split names/preferred
  names/placeholders, `manager01@digipark.com.au` absent, `digipark@` id 1
  manager start 2026-12-25 preserved, `ryan@` id 2 Ryan Liang 3305 c/hr start
  2026-12-21 preserved, no extra/demo/Archived/temp accounts, 0 active
  sessions (all 10 pre-provisioning sessions revoked). Second remote run
  refused exit 1 with zero row changes: `Provisioning failed: Provision
  refused: baseline must contain exactly the two expected accounts
  (manager01@digipark.com.au and ryan@digipark.com.au); found 24 existing
  user(s) or conflicting target emails`. Live HTTP/PWA checks (15): `/api/health`
  200 exact `{"status":"ok","database":"ok"}`; `/login` 200 with no demo
  password hint; unauth `/home` 307 → `/login`; unauth `/api/staff` 401;
  `manifest.webmanifest`, `sw.js`, icons 192/512/maskable 200; manager
  `digipark@digipark.com.au` and employee `elle@digipark.com.au` sign-in
  with `Demo1234` (session cookie HttpOnly+Secure), authenticated `/api/staff`
  returns exact 24 accounts, `/profile` renders Change sign-in email (fixed
  `@digipark.com.au`) + Change password, logout invalidates sessions;
  `manager01@digipark.com.au` login 401; lowercase `demo1234` rejected 401.
  Live `/profile` round-trip on representative employee
  `zyra@digipark.com.au` (desktop 1280×800 + mobile 390×844, fully restored):
  Cancel on email and password dialogs sent no mutation; Confirm on email
  change cleared cookie, redirected `/login`, revoked all sessions (second
  session 401), old email 401 / new email 200, then restored to `zyra@`;
  Confirm on password change cleared cookie, redirected `/login`, revoked all
  sessions, old password 401 / new password 200, then restored to `Demo1234`;
  mobile 390×844 had no horizontal overflow, dialog fit 390px and buttons
  ≥40px. Final D1 state confirmed `zyra@digipark.com.au` original email,
  `Demo1234` restored, 0 active sessions. Logs/probes under gitignored
  `.pipeline/live-phase11-*.{log,json,mjs,err}`. Remaining human follow-up:
  subjective handset/desktop visual review, keyboard/focus and screen-reader
  review, dark/festive theme spot-check.

## RYA-84 manager schedule area/cost/drag-and-drop decisions (Board answers, 2026-12-28)

Board answers from Paperclip interaction `5a93b57d-e798-4779-9a19-c3f9ab9dce2d`
on RYA-84 (recorded in `ANSWERS.md` Q-015). Before writing docs, the Factory
Lead inspected possible legacy area references across seed, bootstrap,
`provision:staff`, migrations (`employee_profiles`, `shifts`, `clock_sessions`,
`timesheet_entries`), schedule APIs/UI and tests.

1. **Areas list (`six_unique_replace`):** six unique areas replacing the four
   legacy defaults — `Manager/Supervisor`, `Retail`, `Birthday Party`,
   `Reception and 7D Cinema`, `Guest Experience`, `7D` (duplicate `Retail`
   dropped); deterministic remap Floor Lead→Manager/Supervisor, Guest
   Desk→Guest Experience, Reception→Reception and 7D Cinema, Kitchen→Retail.
2. **In-use delete (`reassign_then_delete`):** confirmation shows usage counts
   and asks for a replacement remaining area; move references + delete
   atomically; unused delete confirms then deletes; at least one area must
   remain.
3. **Management UI (`schedule_inline_and_settings`):** managers add/delete
   areas directly on the Schedule page (desktop + mobile), synced with
   Settings → Areas.
4. **Cost formula (`base_all_assigned`):** per assigned shift
   `Math.round(durationMinutes × currentHourlyRateCents / 60)`; daily = sum
   for date, weekly = sum Mon–Sun; includes draft + published assigned;
   excludes open/unassigned; location filter applies; AUD cents; base-rate
   estimate only (no payroll penalties/overtime).
5. **Cost display (`desktop_columns_mobile_selected`):** desktop day-column
   daily totals + weekly toolbar total; manager mobile selected-day total +
   weekly total in day and week views; employees never see cost.
6. **Drag devices/fallback (`desktop_drag_plus_fallback`):** desktop pointer
   drag-and-drop from left active-employee list onto open (assign
   immediately), filled (overwrite confirmation), empty (prefilled Add shift
   dialog); accessible keyboard/touch Assign fallback on desktop and manager
   mobile everywhere.
7. **Empty cell drop (`open_prefilled_add_shift`):** opens Add shift dialog
   prefilled with employee/date/area (location = viewed location or default);
   no shift written until Save.

## Phase 12 tasks (verified PASS at 029caa6 — released 2026-12-28)

Phase 12 implements AC-51–AC-55 on branch
`factory/phase-12-schedule-areas-cost-dragdrop` from `main` `1185135` + the
RYA-84 planning commit. Keep all AC-1–AC-50 behavior/tests green after
updating superseded legacy-area assertions. Acceptance Engineer adds the
Phase 12 acceptance contract (pinned selectors/testids, exact API
shapes/statuses/error codes, response fields, test inventory, superseded
assertions) before implementation.

### P12-T1 Fixed default areas, migration `006` and baseline alignment (AC-51)

- `src/lib/seed.ts`: replace `SEED_AREAS` with the six ordered defaults and
  colours — Manager/Supervisor `#40406d`, Retail `#ba4993`, Birthday Party
  `#d97706`, Reception and 7D Cinema `#108f6e`, Guest Experience `#1f77bc`,
  7D `#7c3aed`; remap `SEED_STAFF` area values deterministically (Maya/Owen/
  Elizabeth → Manager/Supervisor; Tessa/Liam/Sora → Guest Experience; Nadia
  → Reception and 7D Cinema; Rianna/Vincent → Retail); keep emails, roles,
  rates, leave and all other seed rows unchanged.
- Add `migrations/006_phase12_schedule_areas.sql` (D1-compatible statements):
  update legacy baseline rows by name in place —
  `Floor Lead` → name `Manager/Supervisor` colour `#40406d`,
  `Guest Desk` → `Guest Experience` `#1f77bc`,
  `Reception` → `Reception and 7D Cinema` `#108f6e`,
  `Kitchen` → `Retail` `#ba4993` — keeping ids and all FK references; then
  insert `Birthday Party` `#d97706` and `7D` `#7c3aed` only when the areas
  table is non-empty and the name is absent (`INSERT ... SELECT ... WHERE
  EXISTS (SELECT 1 FROM areas) AND NOT EXISTS (...)`), so a fresh empty DB
  gets no rows from the migration and the seed/bootstrap creates all six.
  Preserve custom areas and existing custom colour/name edits where possible
  (only legacy names are renamed). Must apply cleanly via both `db.exec`
  (fresh migrated DB helper) and split-statement D1 migration batch.
- `src/lib/bootstrap.ts`: fresh baseline inserts the six areas in order;
  manager profile area remains `area_id = 1` (now Manager/Supervisor).
- `src/lib/provision-staff.ts`: update `REQUIRED_AREAS` to the six new names,
  manifest profile areas (managers `Manager/Supervisor`, employees `Reception
  and 7D Cinema`), and preflight baseline checks (manager profile area
  Manager/Supervisor, ryan profile area Reception and 7D Cinema); keep exact
  24 emails/roles/hashes/reuse/refusal/atomicity/secret-free behavior.
- Tests/fixtures: update `tests/acceptance/ac-01-seed.test.mjs`
  (areas length/list/colours + staff area expectations + snapshot length 6),
  `tests/acceptance/ac-38-bootstrap-health.test.mjs` (areas count 6),
  `tests/acceptance/ac-49-provision-staff.test.mjs` (baseline area list/names
  and expected manifest), `e2e/support/env.ts` (`SEED_AREAS` six, employee
  area names), and every E2E spec/support reference to legacy area names
  (`e2e/04`, `09`, `10`, `11`, `12`, `13`, `15`, `16`, `17`, `18`, `19`,
  `24`, `25`, `26`, `27`, `29`, `31`, `32`, `33`, `34`, `02`, `03`, etc.) to
  the corresponding new names without weakening any assertion. Update
  README/AGENTS/docs legacy-area mentions as needed in P12-T5.
- Add Node acceptance coverage for migration 006: legacy 4-area DB with
  custom area plus rows in `employee_profiles`, `shifts`, `clock_sessions`
  and `timesheet_entries` upgrades to six areas preserving ids/custom
  area/references; fresh empty DB after migrations has 0 areas; seed/reset
  gives exact six; bootstrap fresh DB gives six.

### P12-T2 Area management API + inline Schedule and Settings UI (AC-52)

- `src/lib/store.ts`: add manager usage counts per area (counts from
  `employee_profiles`, `shifts`, `clock_sessions`, `timesheet_entries`) and
  atomic delete-with-reassignment: validate area exists, replacement exists
  and differs when required, refuse deleting the last remaining area;
  update all four reference tables to replacement and delete the area in one
  `db.batch`; no replacement on unused area deletes directly; no replacement
  on in-use area returns `in_use` (no writes). Trim area names; reject
  case-insensitive duplicate names on create/update with 409 and no write.
- APIs: `GET /api/areas` returns usage counts (`staffCount`, `shiftCount`,
  `clockSessionCount`, `timesheetEntryCount`) for managers while employees
  keep `{ id, name, colour }`; `POST /api/areas` trims/validates name (≤120,
  non-empty) + `#RRGGBB` and duplicate 409; `PATCH` validates duplicate too;
  `DELETE /api/areas/{id}` optional query `replacementAreaId` (positive
  integer, different existing id) — unused deletes 200 `{ ok: true }`;
  in-use no replacement 409 with no write; valid replacement returns success
  with moved counts; invalid/same/missing replacement 400/404/409 no write;
  RBAC/401/403 and consistent `{ error }` shape preserved.
- `ScheduleClient.tsx` (manager desktop + mobile): visible "Manage shift
  areas" control/panel listing current areas with usage, inline add form
  (name + colour, validation/error alert), and delete flow: unused →
  confirmation; in-use → dialog showing counts and a required replacement
  select of remaining areas, Confirm performs `DELETE
  /api/areas/{id}?replacementAreaId=`, Cancel/Escape no request; after add/
  delete update local areas state so schedule bands and ShiftDialog options
  refresh (and reload schedule after move/delete); accessible labels/focus,
  ≥40px mobile targets, no overflow 390px.
- `SettingsClient.tsx`: areas tab uses same usage counts/delete-with-
  reassignment flow (no longer blocked forever when in use), stays in sync
  with API; existing edit/add colour flows unchanged.
- Tests: Node HTTP acceptance (manager/employee/unauth RBAC; duplicate/invalid
  create; unused delete; in-use no replacement 409 unchanged; in-use with
  replacement moves all four tables atomically and deletes; invalid
  replacement/same/last area leaves rows intact; usage counts) and
  Playwright coverage in new spec.

### P12-T3 Manager daily/weekly schedule cost computation and UI (AC-53)

- Pure helper (e.g. `src/lib/schedule-cost.ts` or in `rostering.ts`) for
  per-shift cost `Math.round(durationMinutes * hourlyRateCents / 60)`,
  seven-day daily map and weekly total; unit-test exact cases (30-min unpaid
  break, 8h at $32.50 = $260.00, fractional rounding, overnight, zero-rate,
  draft included, open shift null employee excluded, day totals sum to
  week).
- `listSchedule`/`GET /api/schedule` (`src/lib/schedule-store.ts`): for
  manager role only add `costs: { currency: "AUD", dailyCents: { [date]:
  int }, weeklyCents: int }` covering all seven dates (0 defaults) using
  each assigned shift's current employee hourly rate and durationMinutes;
  location filter scopes totals; ignore `q`/search; exclude unassigned open
  shifts; employee responses omit `costs` and expose no rate/cost fields;
  `ShiftRecord`/detail/offer/swap/calendar/employee endpoints unchanged (no
  rate/cost leak).
- `ScheduleClient.tsx`: extend schedule state types with costs; desktop day
  column header renders visible formatted daily cost
  (`data-testid="day-cost"`, `data-date`, `data-cents`); toolbar/summary
  renders weekly cost (`data-testid="weekly-cost"`, `data-cents`) on desktop
  and manager mobile; manager mobile day and week views render selected-day
  cost (`data-testid="mobile-daily-cost"`, `data-date`, `data-cents`) and
  weekly total; format AUD `$1,234.50` two decimals/commas via
  `Intl.NumberFormat`; totals refresh on shift create/edit/delete/reassign/
  publish and week/location/share navigation. Employees never render cost
  UI/testids; keep existing toolbar/legend/day-column testids.
- Tests: Node acceptance/domain for formula/rounding plus HTTP manager costs
  vs employee omission; Playwright asserts visible and data-cents values for
  draft+published shifts, open excluded, break subtracted, location switch,
  reassignment changes cost, mobile day/week display, employee absence.

### P12-T4 Employee list, desktop drag-and-drop, overwrite confirmation, prefilled Add shift and accessible fallback (AC-54)

- `ScheduleClient.tsx` desktop manager layout (≥768px): two-column schedule
  area with left `<aside>` employee list of all active staff
  (`data-testid="employee-list"`, each item `data-testid="employee-list-item"`,
  `draggable`, `data-employee-id`, trimmed name); inactive excluded;
  existing week grid/section/testids preserved; no overflow 1280px; mobile
  layout keeps existing structure/no sidebar.
- Drag state/drop targets: shift blocks (`data-testid="shift-block"`) and
  empty day/area cells (add stable cell testids/data attrs e.g.
  `data-testid="area-cell"`, `data-area-id`, `data-date`); visual drag-over
  indication; dropping elsewhere no-op.
  - Unassigned shift (`employeeId === null`): published open shift calls
    `POST /api/open-shifts/{id}/assign` `{ employeeId }` (resolves requests,
    notifies, remains published); draft unassigned calls `PATCH
    /api/shifts/{id}` with employeeId (stays draft); errors show role=alert
    and leave shift unchanged; refresh schedule/cost.
  - Filled shift: if incoming id equals current employee → no-op/no dialog;
    otherwise open confirmation dialog naming current employee, incoming
    employee, date/time/area; no API call until Confirm; Cancel/Escape
    closes untouched; Confirm calls `PATCH /api/shifts/{id}` with employeeId
    plus existing fields/status preserved; error role=alert retains original;
    refresh block/cost on success.
  - Empty cell: open existing Add shift dialog (`ShiftDialog`) prefilled with
    dragged employee, cell date, area, and location = selected location or
    default first when All locations; extend ShiftDialog defaults/initial
    employee safely; no API call until Save shift; Cancel no mutation.
- Accessible non-drag fallback: every shift on manager desktop and manager
  mobile day/week views has a keyboard/touch reachable Assign control
  (button with accessible name, ≥40px mobile target, visible focus; avoid
  nesting button inside Link — adjust mobile row structure preserving
  existing `data-testid` hooks) that opens an employee chooser dialog for
  active staff. Same semantics: unassigned assigns immediately; filled
  leads to overwrite confirmation; same-employee no-op; Escape closes;
  errors role=alert; focus restored; no drag required for any action. Empty
  cells remain assignable via Add shift dialog.
- CSS (`src/app/globals.css` + mobile Deputy rules as needed): desktop
  sidebar/drop-target/confirm dialog layout at 1280px and manager mobile
  Assign control at 390px without horizontal overflow; keep desktop design
  tokens and mobile Deputy look.
- Tests: E2E drag-and-drop via Playwright `dragTo`/mouse/DnD events for open
  (published + draft), filled confirm/cancel/same-employee/conflict error,
  empty cell prefilled dialog save/cancel; accessible Assign fallback on
  desktop and mobile; reload persistence; existing schedule tests updated
  only for area names/selectors; no weakened assertions.

### P12-T5 Phase 12 acceptance, documentation, verification and release (AC-55)

- Acceptance Engineer: add the Phase 12 acceptance contract to `TASKS.md`
  (pin selectors/testids/data attrs, exact `/api/schedule` `costs` shape,
  area usage/delete API shapes/statuses, overwrite/empty-cell/fallback
  behaviour, test inventory and every superseded legacy-area assertion);
  add new Node acceptance tests for AC-51–AC-53 helpers/DB/API/RBAC and new
  Playwright spec `e2e/35-phase12-schedule.spec.ts` for AC-51–AC-54 across
  desktop 1280px and mobile 390px; update existing tests/fixtures for the
  six default areas (AC-51) without weakening; commit
  `test(acceptance): red tests for phase 12 schedule cost, areas and drag-and-drop`
  on the Phase 12 branch (no `src/**` feature implementation in acceptance).
- Implementer: implement P12-T1..P12-T4 to green; update `README.md` (six
  areas/colours, inline area management, cost formula/display, drag-and-drop
  + accessible fallback + confirmation, migration note),
  `docs/CLOUDFLARE_DEPLOYMENT.md` (migration 006 behavior/preservation, fresh
  bootstrap six areas, updated provisioning baseline names, no new secrets),
  `AGENTS.md` layout/commands notes, and planning docs as needed; run
  `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`,
  `npm run build`, `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
  `git diff --check`, `git status --short`; commit locally only (no push,
  merge or deploy).
- Independent Verifier: grade the exact committed Phase 12 HEAD strictly
  read-only against AC-51–AC-55 + cumulative regression AC-1–AC-50, write
  immutable `.pipeline/verify-<short-sha>.md`, post verbatim report; on PASS
  run assessment-only PR-readiness and record verdict. On FAIL, Factory
  Lead creates fix + fresh verify sub-issues (max 3 rounds, then escalate).
- Factory Lead: on PASS update TASKS/ROADMAP/MAP completion from verified
  evidence; request explicit Board release approval; only after approval
  merge/push verified HEAD to `main`, watch GitHub Actions deploy run (gate
  → remote D1 migration 006 → Worker build/deploy `digipark` → smoke) green,
  verify live `https://digipark.digipark.workers.dev` health/login/manager
  schedule and read-only D1 that six areas exist with intact staff/shift/
  timesheet references; record evidence.

## Phase 12 acceptance contract (adopted at /acceptance, 2026-12-28)

Phase 12 implements `SPEC.md` AC-51–AC-55 on branch
`factory/phase-12-schedule-areas-cost-dragdrop` (base `main` `1185135` +
RYA-84 planning commits `1578498`/`2f0fa29`). The Acceptance Engineer authored
the red tests before implementation; `src/**`, `migrations/**` and the docs
below are owned by the Implementer (P12-T1..P12-T5). This contract pins exact
observable behaviour, selectors, response shapes/statuses, error shape,
migration semantics, test inventory and superseded legacy-area assertions.
All API errors use the consistent `{ error: string }` JSON shape (`400`/`401`/
`403`/`404`/`409`) with no hashes, tokens, secrets or stack traces.

### AC-51 — fixed default areas, migration 006 and baseline alignment

- **Defaults (fresh local seed/`npm run db:reset`, in this id/seed order):**
  1. `Manager/Supervisor` `#40406d`
  2. `Retail` `#ba4993`
  3. `Birthday Party` `#d97706`
  4. `Reception and 7D Cinema` `#108f6e`
  5. `Guest Experience` `#1f77bc`
  6. `7D` `#7c3aed`
  Exactly six rows; legacy names `Floor Lead`, `Guest Desk`, `Reception` and
  `Kitchen` must not exist as seeded areas. Repeated `db:reset` is
  deterministic. Colours are stored/compared lowercase; `src/lib/seed.ts`
  contains no legacy default names.
- **Seeded staff areas (all emails/roles/rates/leave unchanged):**
  Maya Lin, Owen Patel, Elizabeth Petrova → `Manager/Supervisor`; Tessa
  Brooks, Liam Novak, Sora Chen → `Guest Experience`; Nadia Reyes →
  `Reception and 7D Cinema`; Rianna Pereira, Vincent Chen → `Retail`.
  Staff accounts remain exactly Maya + the original eight employees.
- **Migration `migrations/006_phase12_schedule_areas.sql`:** D1-compatible
  SQL (no `BEGIN`/`COMMIT`/`ROLLBACK`/`VACUUM`/`ATTACH`/`DETACH`/`PRAGMA`);
  must apply cleanly via both raw `db.exec` and `splitSqlStatements` D1 batch.
  On an existing DB with legacy rows:
  - rename in place, preserving ids and updating names/colours:
    `Floor Lead` (id 1) → `Manager/Supervisor` `#40406d`; `Guest Desk`
    (id 2) → `Guest Experience` `#1f77bc`; `Reception` (id 3) →
    `Reception and 7D Cinema` `#108f6e`; `Kitchen` (id 4) → `Retail`
    `#ba4993`;
  - preserve all custom areas (id, name, colour) untouched;
  - insert `Birthday Party` `#d97706` and `7D` `#7c3aed` only when the
    `areas` table is non-empty (`EXISTS (SELECT 1 FROM areas)`) and each name
    is absent (`NOT EXISTS` by name), with new auto-increment ids after
    existing ones; re-applying the migration is safe/idempotent;
  - preserve every `area_id` reference in `employee_profiles`, `shifts`,
    `clock_sessions` and `timesheet_entries` (no reference rewritten away
    from the renamed row id);
  - on a fresh empty schema after all migrations, `areas` has 0 rows (the
    migration itself inserts nothing); a custom-only non-empty table keeps
    the custom row and gains only the two missing defaults;
  - fresh production bootstrap (`bootstrapProductionManager`,
    `src/lib/bootstrap.ts`) creates business, two locations, the six areas in
    seed order and the single manager profile with area
    `Manager/Supervisor` (`area_id = 1`).
- **`provision:staff` alignment:** `src/lib/provision-staff.ts` manifest
  profile areas are `Manager/Supervisor` for all five managers (`digipark@`,
  `elizabeth@`, `jing@`, `mark@`, `vincent@`) and `Reception and 7D Cinema`
  for all 19 employees (`ryan@` included); preflight requires the six new
  baseline area names and retains the exact 24 accounts, existing account
  reuse/field preservation, atomic batch/rollback, second-run/conflict
  refusal, remote credential fail-closed and secret-free output behaviour.
- **Area list consumers:** Schedule bands (desktop/mobile), ShiftDialog area
  select, Staff form/filter, clock area select, timesheet area select and
  Settings → Areas read the live `areas` table. On fresh seed the six
  defaults render in seed order (ids 1–6) and custom areas created afterwards
  append by id. Manager mobile day view renders `mobile-schedule`
  `section[aria-label="<area name>"]` bands for all current areas in order
  (empty areas render an empty section), and manager mobile week view uses the
  same area names; the Manage shift areas panel lists every current area.

### AC-52 — manager shift-area management API, store and UI

- **Store helpers (`src/lib/store.ts`):**
  - `listAreas(): Promise<Array<{ id, name, colour }>>` keeps the existing
    manager/employee/page shape (ordered by id).
  - `listAreasWithUsage(): Promise<Array<{ id, name, colour, staffCount,
    shiftCount, clockSessionCount, timesheetEntryCount }>>` returns counts
    from `employee_profiles`, `shifts`, `clock_sessions` and
    `timesheet_entries` per area (ordered by id).
  - `createArea({ name, colour })` trims name, trims/lowercases colour,
    rejects case-insensitive duplicate names with `ApiError(409)` and makes no
    write.
  - `updateAreaRecord(id, { name, colour })` trims/normalizes and rejects
    case-insensitive duplicate names belonging to another area with
    `ApiError(409)` and no write; a case-only rename of the same area is
    allowed.
  - `deleteAreaRecord(id, replacementAreaId?)`:
    - returns `{ ok: true, deletedAreaId, replacementAreaId:
      replacementAreaId ?? null, moved: { staffCount, shiftCount,
      clockSessionCount, timesheetEntryCount } }` where `moved` equals rows
      changed; unused area with no replacement deletes with all-zero `moved`;
    - in-use area (any row in the four tables) with no replacement throws
      `ApiError(409)` and changes no rows;
    - deleting the sole remaining area (even if unused) throws
      `ApiError(409)` and changes no rows;
    - replacement equal to `id` throws `ApiError(400)`; nonexistent
      replacement throws `ApiError(404)`; missing target throws `ApiError(404)`;
    - valid replacement (different existing id) updates `area_id` in
      `employee_profiles`, `shifts`, `clock_sessions` and `timesheet_entries`
      to the replacement and deletes the area in **one atomic `db.batch`**;
      any failure rolls back all updates and the delete with zero partial
      changes.
- **HTTP contract:**
  - `GET /api/areas` — authenticated (`401 { error }` unauthenticated).
    Manager response `200`:
    `{ "areas": [{ "id": 1, "name": "...", "colour": "#...",
    "staffCount": 0, "shiftCount": 0, "clockSessionCount": 0,
    "timesheetEntryCount": 0 }] }` (integer counts);
    employee response remains exactly `{ id, name, colour }` per area with no
    usage/cost/rate keys.
  - `POST /api/areas` — manager only (`401` unauth, `403` employee), body
    exactly `{ name, colour }` (unknown keys 400). `name` trimmed non-empty,
    max 120 characters; `colour` matches `#RRGGBB` (trimmed/lowercased);
    invalid 400 `{ error }`; case-insensitive duplicate existing name 409
    `{ error }` with no write; success `201 { "area": { "id", "name",
    "colour" } }`.
  - `PATCH /api/areas/{id}` — manager only; body any of `{ name, colour }`
    (unknown keys 400); non-integer/invalid id 400; missing area 404; invalid
    values 400; duplicate other name case-insensitive 409 no write; success
    `200 { "area": { "id", "name", "colour" } }`. Existing colour/name edit
    flows remain.
  - `DELETE /api/areas/{id}[?replacementAreaId=<id>]` — manager only.
    Non-integer/invalid id 400; missing area 404. Empty/absent replacement is
    "no replacement". Non-empty replacement must be a positive integer
    (`400` otherwise), different (`400` same id) and existing (`404`).
    Unused area with no replacement → `200 { "ok": true, "deletedAreaId": id,
    "replacementAreaId": null, "moved": { all 0 } }`. In-use no replacement →
    `409 { error }` no row changes. Sole remaining area → `409 { error }` no
    changes. Valid replacement → all four tables moved + area deleted
    atomically; `200 { "ok": true, "deletedAreaId": id,
    "replacementAreaId": replacementId, "moved": { staffCount, shiftCount,
    clockSessionCount, timesheetEntryCount } }` with moved counts equal to
    rows changed. Any rejection leaves area, references and count rows
    unchanged.
- **Schedule inline UI (`ScheduleClient.tsx`, manager desktop + mobile):**
  - Toolbar control button accessible name `Manage shift areas`
    (`data-testid="manage-areas-button"`). Toggles an inline panel
    `[data-testid="manage-areas-panel"]` with `aria-label="Manage shift areas"`.
  - Panel lists current areas as `[data-testid="manage-area-row"]`
    `[data-area-id="<id>"]`, carrying `data-staff-count`, `data-shift-count`,
    `data-clock-session-count`, `data-timesheet-entry-count` and visible
    usage text `Staff: N · Shifts: N · Clock sessions: N · Timesheets: N`,
    plus a `Delete` button scoped to the row.
  - Panel exposes an `Add area` button that opens form
    `[data-testid="manage-area-form"]` with `aria-label="Add area form"`,
    labelled `Name` and `Colour` inputs, `Save area` and `Cancel` buttons and
    `role="alert"` for validation/duplicate errors. Saving posts
    `POST /api/areas`; success immediately adds the area row/band and
    ShiftDialog option, persists across reload and appears in Settings →
    Areas. Cancel makes no request.
  - Deleting any area (Schedule panel or Settings → Areas) opens an in-app
    `role="dialog"` accessible name **`Delete area`** (replaces
    `window.confirm` for areas) showing area name and the four usage counts.
    Unused area: dialog has `Cancel` and `Confirm delete`; confirming sends
    `DELETE /api/areas/{id}` with no query. In-use area: dialog shows counts
    and a labelled `Replacement area` select (placeholder option
    `Select replacement area`, options = all other existing areas by id/name,
    never the target), `Confirm delete` disabled until a replacement is
    chosen; confirming sends
    `DELETE /api/areas/{id}?replacementAreaId=<id>`. Cancel, Escape or
    backdrop click closes with zero requests/mutations. API errors render in
    `role="alert"` inside the dialog, keep the dialog/rows unchanged. Success
    removes the area, moves/refreshes Schedule bands (moved shifts render
    under the replacement band) and refreshes Settings rows.
  - Settings → Areas rows `[data-area-row][data-area-id]` carry the same four
    `data-*-count` attributes and visible usage text; its `Delete` action uses
    the same `Delete area` dialog behaviour and stays in sync with the API.
  - All controls are keyboard reachable with visible focus, ≥40px touch
    targets at 390px, dialogs fit 390px and there is no horizontal overflow
    at 1280px or 390px.

### AC-53 — manager-only daily/weekly schedule cost

- **Pure helper module `src/lib/schedule-cost.ts`** (required exports):
  - `SCHEDULE_COST_CURRENCY = "AUD"`.
  - `computeShiftCostCents(durationMinutes, hourlyRateCents)` returns
    `Math.round(durationMinutes * hourlyRateCents / 60)` (integer cents,
    positive half-up via `Math.round`; zero rate/duration → 0).
  - `computeScheduleCosts({ weekStart, shifts, hourlyRatesByEmployeeId })`
    where each shift is `{ date, durationMinutes, employeeId }` and
    `hourlyRatesByEmployeeId` is a plain object keyed by employee id; returns
    `{ currency: "AUD", dailyCents: { [YYYY-MM-DD]: integer }, weeklyCents:
    integer }` for all seven dates from `weekStart` (Mon) through +6, default
    0 for no shifts; includes every non-null `employeeId` shift (draft and
    published alike; caller supplies shifts), excludes `employeeId === null`,
    ignores dates outside the seven-day window, rounds per shift before
    summing day totals, and `weeklyCents` is exactly the sum of the seven
    `dailyCents` values. Pay per shift = paid `durationMinutes`
    (`end − start − unpaidBreak`, cross-midnight supported) × employee's
    current `employee_profiles.hourly_rate_cents`; the whole shift cost is
    attributed to `shifts.work_date`.
  - `formatAudCents(cents)` formats `$1,234.50` / `$0.00` / `$260.00` with
    two decimals, thousands commas and `$` (AUD).
- **`GET /api/schedule` (`src/lib/schedule-store.ts` + route):**
  - unauthenticated remains `401 { error }`.
  - manager response adds exactly
    `"costs": { "currency": "AUD", "dailyCents": { "<7 dates>": <int>, ... },
    "weeklyCents": <int> }` with all seven dates present (0 defaults);
    computed over manager-visible week shifts (draft + published assigned
    included; open/unassigned excluded) using each assigned employee's current
    rate; `locationId` filter scopes totals; `q` search and `employeeId`/
    `areaId` display filters do **not** change totals; weekStart changes use
    that week. Create/edit/delete/reassign/publish/rate change reflect on the
    next response.
  - employee response omits `costs` entirely and every schedule/shift record
    exposes no `costs`, `costCents`, `hourlyRateCents`, `hourly_rate_cents`
    or rate/cost fields. No cost/rate leakage on employee/shift detail,
    open-shift, offer, swap, calendar, profile or schedule endpoints.
- **UI (`ScheduleClient.tsx`):**
  - Manager desktop: each of the seven
    `[data-testid="day-column"][data-date="<date>"]` headers contains
    `[data-testid="day-cost"][data-date="<same>"][data-cents="<int>"]`
    whose visible text is the formatted AUD amount; the toolbar/summary
    contains `[data-testid="weekly-cost"][data-cents="<int>"]` with visible
    formatted weekly AUD.
  - Manager mobile (day and week views): selected day's cost renders as
    `[data-testid="mobile-daily-cost"][data-date="<selectedDate>"]
    [data-cents="<int>"]` with visible formatted AUD, and
    `[data-testid="weekly-cost"][data-cents="<int>"]` is visible with visible
    weekly formatted AUD; selecting another day updates `data-date`/`data-cents`.
  - Employee schedule (desktop/mobile) renders no `day-cost`, `weekly-cost`
    or `mobile-daily-cost` elements, no `data-cents`, no cost text/attributes
    and no cost UI; existing toolbar/legend/navigation/day-column testids and
    behaviours remain intact.

### AC-54 — employee list, drag-and-drop and accessible Assign fallback

- **Desktop manager layout (≥768px, tested 1280×800):**
  - Left-hand `<aside data-testid="employee-list">` adjacent to the week grid
    contains one `[data-testid="employee-list-item"]` per **active** staff
    account (all active managers + employees by ascending user id; inactive
    staff excluded). Each item has `draggable="true"`,
    `data-employee-id="<id>"`, and visible trimmed full name
    (`firstName lastName` trimmed; no trailing space for single-word names).
  - Existing toolbar (Location, Search employees, Add shift, Publish all
    drafts), legend, week nav, `day-column`, `area-band`, `shift-block`,
    Open shifts and Offers/swaps sections/testids remain present and
    functional; no horizontal overflow at 1280px.
  - Every grid cell renders
    `[data-testid="area-cell"][data-area-id="<id>"][data-date="<date>"]`
    containing its shift blocks (one cell per area × 7 days). Shift blocks
    keep `data-testid="shift-block"`, `data-shift-id`, `data-date`,
    `data-status`, `data-open`, `data-employee-id` (when assigned) and
    warnings.
- **HTML5 drag-and-drop contract:** dragging an `employee-list-item` sets
  `event.dataTransfer` with `text/plain` = employee id string
  (`setData("text/plain", String(employeeId))`); valid targets are shift
  blocks and empty `area-cell`s; they call `preventDefault` on dragover, set
  `data-drag-over="true"` while hovered and clear it on dragleave/drop/end.
  Dropping elsewhere does nothing. After successful assignment refresh
  schedule/costs and reload persistence.
  - **Unassigned published open shift (`employeeId === null`, status
    `published`):** no confirmation dialog; calls
    `POST /api/open-shifts/{id}/assign` with `{ employeeId }` (existing
    open-shift semantics: pending requests resolved/approved/not_selected,
    notifications sent, shift remains published); block updates to assignee
    name and cost refreshes.
  - **Unassigned draft shift (`employeeId === null`, status `draft`):** no
    dialog; calls `PATCH /api/shifts/{id}` carrying the existing fields
    (locationId, areaId, date, startTime, endTime, breakMinutes, notes,
    status `draft`) plus new `employeeId`; stays draft; cost refreshes.
  - **Filled shift, different employee:** opens `role="dialog"` accessible
    name **`Reassign shift`** before any API request. Dialog visible text
    names the current employee, incoming employee, shift date
    (`formatShiftDate(date)`), time (`formatTime12h(startTime) – formatTime12h(endTime)`)
    and area name. Buttons `Cancel` and
    `Confirm reassign`. Cancel/Escape/backdrop closes with zero API mutation.
    Confirm calls `PATCH /api/shifts/{id}` with `employeeId` plus all existing
    shift fields/status preserved (notifications follow existing update
    semantics); success closes dialog, updates block and cost. Error response
    shows `role="alert"` in the dialog, keeps original employee/shift
    unchanged and dialog open.
  - **Filled shift, same employee:** complete no-op — no dialog and no API
    request.
  - **Empty cell (no shift in that area/date):** opens existing Add shift
    dialog (`role="dialog"` accessible name `Add shift`, ShiftDialog)
    prefilled: Employee = dragged employee id (`#shift-employee`), Date =
    cell date (`#shift-date`), Area = cell area id (`#shift-area`), Location
    (`#shift-location`) = currently selected location id when a location
    filter is selected, otherwise the first/default location id. No API
    request or shift row created before clicking `Save shift`; Cancel/Escape
    makes no mutation. Save creates the shift via `POST /api/shifts` and
    refreshes block/cost.
  - Assignment validation failures (inactive/conflict/400/409) show a visible
    `role="alert"` error on the schedule/dialog and leave the shift unchanged.
- **Accessible non-drag fallback (desktop and manager mobile day & week
  views):** every shift (unassigned or filled) exposes a keyboard/touch
  reachable button `[data-testid="assign-shift"]` with accessible name
  `Assign` (not nested inside a link; preserve existing `mobile-shift` /
  `deputy-week-block` testids and row/detail navigation). On mobile the button
  is ≥40px × ≥40px; visible `:focus-visible` styling on desktop/mobile.
  Clicking opens `role="dialog"` accessible name **`Assign employee`**
  containing labelled select `Employee` (placeholder `Select employee` +
  active staff options), buttons `Cancel` and `Assign shift` (disabled until
  a staff option is chosen). On `Assign shift`:
  - unassigned shift → immediately performs the same published/open-shift
    assign or draft PATCH as drag-and-drop (no extra confirmation);
  - filled shift with a different employee → closes chooser and opens
    `Reassign shift` confirmation with identical semantics/text/buttons;
  - filled shift with the same employee → no-op, closes chooser, zero API
    requests;
  - Escape/Cancel/backdrop closes with zero request; focus moves into the
    dialog on open and returns to the triggering `Assign` button on close;
    errors render `role="alert"` and leave the shift unchanged; dialogs fit
    390px; no horizontal overflow at 390px or 1280px.
- Existing Edit/ShiftDialog flows, open-shift list Approve/Assign, and
  existing manager mobile visual structure remain functional; manager mobile
  shows no left employee sidebar/drag list.

### AC-55 — documentation and regression contract

- `README.md` documents: six areas with their exact colours; inline
  `Manage shift areas` add/delete including atomic in-use reassignment and
  Settings sync; cost formula (`Math.round` paid duration × current hourly
  rate / 60, draft+published assigned, open excluded, location scope, AUD
  cents) and daily/weekly desktop/mobile display; desktop drag-and-drop from
  the active-employee list onto open/filled/empty targets with overwrite
  confirmation and empty-cell prefilled Add shift, plus the accessible
  `Assign` fallback; migration `006_phase12_schedule_areas` in-place upgrade
  note.
- `docs/CLOUDFLARE_DEPLOYMENT.md` documents migration
  `006_phase12_schedule_areas.sql`: in-place rename of legacy baseline areas,
  addition of `Birthday Party` and `7D`, preserved ids/references/custom
  areas, safe/empty on a fresh DB, fresh bootstrap creating six areas with
  manager profile `Manager/Supervisor`, and aligned `provision:staff`
  baseline names (`Manager/Supervisor`, `Reception and 7D Cinema`) with no
  new credentials/secrets.
- `AGENTS.md` layout/notes reference migration `006_phase12_schedule_areas`
  (or migrations `001`–`006`). Planning docs contain AC-51–AC-55, ROADMAP
  Phase 12, ANSWERS Q-015, MAP RYA-84/Phase 12 and this contract heading. No
  literal secrets, Cloudflare tokens/account ids or scrypt password hashes in
  docs/tooling/tests.

### Test inventory mapped to AC-51–AC-55

- `tests/acceptance/ac-51-phase12-areas.test.mjs`: fresh `db:reset` exact
  six ordered areas/colours, legacy names absent, deterministic staff remap
  with unchanged rates/leave/emails/roles, repeated reset determinism, fresh
  production bootstrap six areas + manager `Manager/Supervisor`, seed source
  defaults.
- `tests/acceptance/ac-51-migration-006.test.mjs`: migration file exists,
  D1-compatible SQL, legacy 4-area + custom fixture renamed in place with ids
  and all four reference tables preserved, idempotent re-apply, split-statement
  D1 batch path, fresh empty schema 0 areas + custom-only adds only missing
  defaults.
- `tests/acceptance/ac-52-area-management.test.mjs`: route/RBAC/validation
  wiring tokens (`listAreasWithUsage`, `replacementAreaId`, max 120, manager
  guards), store usage counts, trimmed/normalized create/update + 409
  case-insensitive duplicates no write, unused delete, in-use 409 no
  replacement, same/nonexistent replacement rejections, valid replacement
  moved counts across all four tables, atomic rollback on trigger failure,
  sole remaining area 409.
- `tests/acceptance/ac-53-schedule-cost.test.mjs`: helper exports/formula/
  rounding (`Math.round` half-up)/30-min break/8h $32.50 = $260/overnight/
  zero rate/draft+published/open-null/daily-sum-equals-week/AUD formatting;
  `listSchedule` manager costs seven dates + weekly, location scoping,
  search/employee/area filters ignored, employee omission/no rate-cost leak,
  current rate change, reassignment, edit/delete/publish/week change; route
  wiring.
- `tests/acceptance/ac-55-phase12-docs.test.mjs`: README, Cloudflare runbook
  and AGENTS documentation contract, planning-doc consistency and
  no-secrets/no-hash scan.
- `e2e/35-phase12-schedule.spec.ts`: AC-51/AC-52 API + desktop/mobile inline
  area management and Settings sync; AC-53 desktop daily/weekly and mobile
  day/week cost values plus location/search/reassignment/updates/employee
  absence; AC-54 desktop drag-and-drop (published open, draft open, filled
  confirm/cancel/Escape/same/error/cost, empty cell prefilled cancel/save,
  drag-over/drop-elsewhere), desktop and mobile accessible `Assign` fallback
  (chooser, same semantics, focus, ≥40px mobile targets, error), left
  employee list active-only/draggable, reload persistence and no overflow at
  1280×800/390×844.
- Updated existing tests (superseded legacy-area/schema assertions, no
  `.skip`/`.only`, no weakened coverage):
  - `tests/acceptance/ac-01-seed.test.mjs` — four areas → six ordered
    defaults/colours, legacy names absent, staff area expectations remapped,
    snapshot area length 6.
  - `tests/acceptance/ac-09-to-18-schema.test.mjs`,
    `ac-19-to-23-schema.test.mjs`, `ac-24-to-28-schema.test.mjs`,
    `ac-29-to-32-schema.test.mjs` — seeded area counts 4 → 6.
  - `tests/acceptance/ac-36-data-layer.test.mjs` — migrations table includes
    `006_phase12_schedule_areas`; pinned migration files now 001..006.
  - `tests/acceptance/ac-36-remote-batch.test.mjs` — remote migration expects
    six atomic batches including `006_phase12_schedule_areas`.
  - `tests/acceptance/ac-38-bootstrap-health.test.mjs` — bootstrap area count
    6, exact six names/colours/order, manager profile area
    `Manager/Supervisor`.
  - `tests/acceptance/ac-47-profile-security.test.mjs` — fixture area names
    updated to the six new names.
  - `tests/acceptance/ac-49-provision-staff.test.mjs` — manifest area
    expectations managers `Manager/Supervisor` / employees
    `Reception and 7D Cinema`; baseline fixture six areas; missing-area
    preflight removes `7D`; local D1 baseline six areas with manager area 1
    and ryan area 4 (`Reception and 7D Cinema`).
  - `e2e/support/env.ts` — `SEED_AREAS` six ordered defaults/colours;
    `SEED_EMPLOYEES` areas remapped.
  - `e2e/01-seed-auth.spec.ts` — seeded `/api/areas` length 6.
  - `e2e/04-settings.spec.ts` — baseline areas length 6 and renamed area
    lookups (Retail/Guest Experience).
  - All E2E specs/support referencing legacy names
    (`Floor Lead`→`Manager/Supervisor`, `Guest Desk`→`Guest Experience`,
    `Reception`→`Reception and 7D Cinema`, `Kitchen`→`Retail`) updated
    (`02`, `03`, `04`, `09`, `10`, `11`, `12`, `13`, `15`, `16`, `17`, `18`,
    `19`, `26`, `27`, `29`, `31`, `32`, `33`, `34`, `support/env.ts`,
    `support/phase2.ts`, `support/phase3.ts`); non-area prose channel/news
    fixtures (`Kitchen Crew`, `Kitchen prep`, `Kitchen closes`) intentionally
    unchanged.

### Manual validation (Phase 12)

After Independent Verifier PASS and explicit Board release approval:
production D1 migration `006_phase12_schedule_areas.sql` is applied by the
approved CI pipeline and read-only verification confirms exactly six default
areas (plus any custom areas), intact `employee_profiles`/`shifts`/
`clock_sessions`/`timesheet_entries` references and the 24 provisioned
accounts' baseline areas; live manager schedule/cost/area add-delete-move and
drag/drop + fallback smoke on `https://digipark.digipark.workers.dev`;
subjective handset/desktop visual review of the two-column schedule,
drag-over/confirmation feedback, mobile cost strip and keyboard/screen-reader
focus behavior; release-gate evidence (`db:reset`, lint, typecheck, test,
build, gate, test:e2e, build:worker, `git diff --check`, clean status) on the
exact Phase 12 HEAD.

### Phase 12 — Manager schedule cost, configurable shift areas and drag-and-drop assignment (VERIFIED PASS)

- **Verified commit:** `029caa6591ed85fd1256c921f65fcba23d2ec120` on
  `factory/phase-12-schedule-areas-cost-dragdrop` (base `main` `1185135`;
  planning commits `1578498`/`2f0fa29`, acceptance contract + red tests
  `c75dd42`, implementation `029caa6`).
- **Independent Verifier evidence:** `.pipeline/verify-029caa6.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material findings, 0 open findings,
  2 non-blocking advisories A1–A2. Commands passed at exact HEAD: `git diff
  --check` (worktree and `1185135..HEAD`), `npm run db:reset`, `npm run gate`
  (lint, typecheck, 88/88 Node tests, Next build), `npm run build:worker`,
  `npm run test:e2e` (169/169 Chromium incl. all 7 `e2e/35-phase12-schedule`
  tests and updated legacy-area regressions), targeted Phase 12 Node specs
  (15/15), hygiene scan, and independent migration/HTTP/UI probes.
- **ACs verified:** AC-51 fixed six default areas/colours + deterministic
  staff remap, migration `006_phase12_schedule_areas.sql` in-place upgrade
  preserving ids/references/custom areas and fresh-empty safety, fresh
  bootstrap six areas, `provision:staff` baseline alignment with exact 24
  accounts/refusal/atomicity/secret-free behavior; AC-52 manager area usage
  counts, validation/duplicate 409, unused delete, in-use delete with atomic
  four-table reassignment, invalid/same/nonexistent/last-area refusals, RBAC
  and inline Schedule + Settings "Manage shift areas" add/delete flows;
  AC-53 manager-only `costs` (`Math.round(durationMinutes *
  hourlyRateCents / 60)`, draft+published assigned, open excluded, location
  scoped, search ignored) with desktop day/weekly and manager mobile
  selected-day/weekly AUD display and employee privacy; AC-54 desktop active
  employee list, drag-and-drop onto open/draft/filled/empty targets with
  overwrite confirmation and prefilled Add shift, plus accessible Assign
  fallback on desktop and manager mobile; AC-55 docs and cumulative AC-1..AC-50
  regression.
- **Tasks complete:** P12-T1, P12-T2, P12-T3, P12-T4, and P12-T5
  (verified through RYA-85 → RYA-86 → RYA-87 PASS and released 2026-12-28).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** A1 — desktop grid drop-target
  emptiness is derived from search-filtered shifts, so an active employee
  search can make an occupied cell appear empty and open Add shift (no data
  corruption; Save still validates server-side); A2 — area delete dialogs use
  usage counts captured at render time, so concurrent changes by another
  manager can show stale counts until post-delete refresh (server remains
  authoritative).
- **Release completed 2026-12-28:** Board approved release-gate interaction
  `4f76ebe5-8107-4f5f-befb-357174451232` (accepted 2026-12-28T02:32:14Z).
  Verified HEAD `029caa6` plus docs PASS record `69c6073` fast-forwarded into
  `main` (`1185135..69c6073`) and pushed; GitHub Actions run `52210276015`
  green — gate PASS (lint, typecheck, 88/88 Node tests, Next build), remote
  D1 migration `006_phase12_schedule_areas` applied (`2026-12-28T02:35:17.331Z`),
  Worker build/deploy `digipark` PASS, deploy `smoke check digipark` PASS.
  Read-only D1 verification (pre- and post-live): migrations 001–006 recorded;
  exact six default areas with ids/colours `1 Manager/Supervisor #40406d`,
  `2 Guest Experience #1f77bc`, `3 Reception and 7D Cinema #108f6e`,
  `4 Retail #ba4993`, `5 Birthday Party #d97706`, `6 7D #7c3aed`; 24
  users / 24 profiles exact manifest alignment (5 managers / 19 employees,
  0 mismatches); 1 pre-existing draft shift untouched; 0 orphaned area
  references across profiles/shifts/clock sessions/timesheet entries (24/1/0/0
  rows; 5 manager profiles in Manager/Supervisor, 19 employee profiles + 1
  shift in Reception and 7D Cinema).
  Live HTTP smoke at `https://digipark.digipark.workers.dev` (24 checks):
  `/api/health` 200 exact JSON, `/login` 200 no demo hint, manager
  `digipark@digipark.com.au` `Demo1234` login, six default areas/colours,
  manager-only AUD schedule costs (`day/week` $148.73 for 270m × $33.05/hr;
  open shift excluded, location scoped, search ignored), area add /
  duplicate 409 / invalid 400 / usage counts / in-use delete with
  `replacementAreaId=2` atomically moving 2 shifts / unused delete, open-shift
  assign, filled-shift overwrite PATCH + cost recompute, employee privacy
  (no costs/usage, area POST 403), logout invalidation; temporary records
  deleted and baseline shift unchanged.
  Live UI smoke (18 checks, Chromium desktop 1280×800 + mobile 390×844):
  manager login, six area bands in order, seven day cost cells + weekly cost
  $0.00, 24 active employees left of week grid, inline Manage shift areas
  add/delete synced with six defaults, assigned draft shift `$148.73`
  day/week cost, drag to empty cell opens prefilled Add shift dialog with no
  write on Cancel, accessible Assign fallback chooser, drag onto filled
  shift opens overwrite confirmation naming current/incoming employee, date,
  time and area with Cancel sending no request, Confirm reassign PATCH 200 +
  cost recompute + reload persistence, mobile selected-day/weekly cost in day
  and week views, mobile Assign fallback chooser + overwrite confirm, no
  horizontal overflow at 1280px/390px, employee sees no cost/drag/area/Assign
  controls. Cleanup/final D1 probe: exact six default areas restored, 24
  accounts intact, pre-existing shift unchanged, 0 orphaned references;
  sessions created by the smoke checks revoked (pre-existing session id 33
  left untouched). Logs/probes under gitignored `.pipeline/live-phase12-*`.
  Remaining human follow-up: subjective handset/desktop visual review of the
  two-column schedule, drag-over/confirmation feedback, mobile cost strip and
  keyboard/screen-reader focus behavior; advisories A1–A2 non-blocking.

## RYA-95 employee strip hours counter and Digipark Sydney location decisions (Board answers, 2026-12-28)

Board answers from Paperclip interaction `14b1437e-c8fb-4e5e-8d69-8e788621eee3`
on RYA-95 (recorded in `ANSWERS.md` Q-016). Before writing docs, the Factory
Lead inspected the Phase 12 schedule employee strip/API/cost logic, location
schema (`employee_profiles`, `shifts`, `clock_sessions`, `timesheet_entries`,
`shift_offers`), Settings → Locations API/UI, seed/bootstrap/provisioning
baseline code, the existing two-location test inventory, and read-only
production D1 locations (id 1 `Kestrel Pavilion` referenced by all 24 profiles;
id 2 `North Quay` unreferenced; 0 shifts/clock/timesheets).

1. **Week scope (`viewed_week`):** counter totals the week currently shown on
   Schedule (Monday–Sunday `weekStart..weekStart+6`), following previous/next/
   today navigation, not today's fixed calendar week.
2. **Hours basis (`paid_minus_break`):** scheduled start-to-end span minus
   unpaid break, matching existing `ShiftRecord.durationMinutes`/schedule cost.
3. **Shift status (`draft_and_published`):** draft + published assigned shifts
   count; open/unassigned, approved leave and unavailable entries excluded.
4. **Location filter + baseline (`follow_location` + extra direction):** counter
   follows the Schedule location filter (All locations = all); there should be
   only one location for now named `Digipark Sydney`, and it should stay easy
   for any manager to add new location(s) via existing Settings → Locations
   add/edit/delete.
5. **Overnight shifts (custom):** no overnight shifts occur in this use case;
   no special week-boundary splitting is added; existing timing behavior stays
   unchanged and shifts attribute wholly to work date.
6. **Display surface (`desktop_strip_only`):** desktop drag-and-drop employee
   strip only, right beside each active employee's name; mobile/accessible
   pickers unchanged.
7. **Partial-hour rounding (`nearest_hundredth`):** nearest 0.01 hrs, exactly
   two decimals with `hrs` suffix (`0.00 hrs`, `1.00 hrs`, `7.67 hrs`).

## Phase 13 tasks (verified PASS at 8dfaaff — released 2026-12-28)

Phase 13 implements AC-56–AC-58 on branch
`factory/phase-13-hours-counter-digipark-sydney` from `main` `b4091a3` + the
RYA-95 planning commit. Keep all AC-1–AC-55 behavior/tests green after
updating superseded two-location assertions to the single `Digipark Sydney`
baseline (temporary second locations may be created/cleaned up via manager API
in tests that exercise location scoping/filters). Acceptance Engineer adds the
Phase 13 acceptance contract (pinned selectors/testids, exact formatting/
rounding cases, migration fixture matrix, test inventory, superseded location
assertions) before implementation.

### P13-T1 Desktop employee strip assigned-hours counter (AC-56)

- Add pure helper `src/lib/schedule-hours.ts` (or equivalent pinned by the
  acceptance contract): compute per-employee assigned paid minutes/hours for a
  viewed `weekStart` using shifts with non-null `employeeId`, `date` within
  `weekStart..weekStart+6`, draft or published status, finite positive
  `durationMinutes` (= end−start−unpaid break from existing timing helpers);
  exclude open/unassigned/out-of-week/leave/unavailable; ignore employee
  search text; compute rounded hundredths from total minutes deterministically
  (`Math.round(minutes * 100 / 60)` or equivalent) and format as
  `${hours.toFixed(2)} hrs` with zero/invalid → `0.00 hrs` (e.g. 0 → `0.00
  hrs`, 60m → `1.00 hrs`, 450m → `7.50 hrs`, 460m → `7.67 hrs`, 1m → `0.02
  hrs`).
- `src/components/ScheduleClient.tsx`: in the desktop manager left-hand
  employee strip (`employee-list-item`, active staff only), render the counter
  inline beside the employee name on the same row: `data-testid="employee-hours"`
  (plus optional `data-hours="X.XX"`), text `X.XX hrs`, title/accessible
  association as appropriate; derive from the loaded `schedule.shifts` and
  `weekStart` so it refreshes immediately on existing reloads after
  assign/reassign/edit/delete/publish/week/location changes. Keep strip
  drag/drop, name, `data-employee-id`, existing test IDs and desktop layout
  intact; no counter for employees or mobile/accessible pickers.
- `src/app/globals.css`: style name + counter row with tabular numerals,
  readable contrast, right-side placement and no horizontal overflow at
  1280px; keep mobile styles unchanged.
- Focused checks: `npm run typecheck`, `npm run lint`, targeted Node tests for
  schedule hours helper/formatter and existing Phase 12 schedule tests.

### P13-T2 Single Digipark Sydney baseline, migration 007 and manager-addable locations (AC-57)

- `src/lib/seed.ts`: `SEED_LOCATIONS` becomes exactly one location
  `{ id: 1, name: "Digipark Sydney", address/state preserved from prior
  baseline }`; remap all `SEED_STAFF` primary locations to it; keep seeded
  business name `Kestrel Pavilion`, areas, staff emails/roles/rates/leave/
  other rows unchanged and seed idempotent.
- `src/lib/bootstrap.ts`: fresh production baseline inserts business, exactly
  one `Digipark Sydney` location (id 1), six areas and private manager attached
  to location id 1; no `North Quay`/second location.
- `src/lib/provision-staff.ts`: update `REQUIRED_LOCATIONS` to
  `["Digipark Sydney"]`, manifest `location` values for all 24 accounts and
  preflight location checks/baseline fixtures; preserve exact emails/roles/
  names/areas/rates/dates/reuse/atomic rollback/second-run refusal/secret-free
  output.
- Add D1-compatible forward-only `migrations/007_phase13_location.sql`:
  identify legacy baseline `North Quay` and primary `Kestrel Pavilion` (or
  already `Digipark Sydney`) rows by name; move references from `North Quay`
  to primary across `employee_profiles.primary_location_id`,
  `shifts.location_id`, `clock_sessions.location_id`,
  `timesheet_entries.location_id`, `shift_offers.target_location_id`; rename
  primary location in place to `Digipark Sydney` preserving id/address/state;
  delete legacy `North Quay` only after refs moved; preserve custom locations/
  areas; no inserts on fresh empty DB; safe no-op when already consolidated;
  compatible with `db.exec` and split-statement D1 migration batch.
- Retain/test existing manager Settings → Locations add/edit/delete (desktop
  and manager mobile): add location via `POST /api/locations`, persists and
  appears in Schedule location filter and Staff primary location select,
  edit/delete unused, in-use delete rejected without orphans; RBAC unchanged
  (manager only, employee 401/403).
- Update existing baseline-location expectations in Node/E2E fixtures/specs
  (e.g. `ac-01`, schema tests, `ac-38`, `ac-47`, `ac-49`, `ac-51`, E2E
  support/`01`, `02`, `03`, `04`, `09`, `10`, `11`, `12`, `13`, `15`, `16`,
  `17`, `18`, `19`, `26`, `27`, `29`, `31`, `32`, `33`, `34`, `35`) to
  `Digipark Sydney`, using temporary manager-created locations where a second
  location is needed; no assertions weakened/skipped.
- Focused checks: `npm run db:reset`, `npm run typecheck`, targeted Node tests
  for migration 007/seed/bootstrap/provisioning/locations API.

### P13-T3 Phase 13 acceptance and E2E coverage (AC-56–AC-58)

- Node acceptance tests: schedule-hours helper unit coverage (zero/partial/
  rounding/out-of-week/open/unassigned/leave exclusion/location scoping/
  formatting), migration 007 matrix (legacy two-location DB with rows in all
  five referencing tables, custom location preserved, fresh empty DB zero
  rows, already-consolidated no-op, idempotent/statement split path, no
  orphaned refs), seed exact one `Digipark Sydney` location + idempotency,
  bootstrap single location + manager attached, provisioning manifest/
  preflight/refusals updated, manager location CRUD/RBAC regression.
- Playwright: desktop 1280px manager schedule hours strip spec covering
  `0.00 hrs`/`1.00 hrs`/`7.50 hrs`/`7.67 hrs` examples, every active employee
  has counter right of name on same row, draft+published assigned counted,
  open/other-week excluded, location filter scope with temporary second
  location, week navigation, live update after drag assignment/reassign/edit/
  delete/publish, reload persistence, no horizontal overflow at 1280px and no
  counter on employee/mobile views; manager Settings → Locations add new
  location, see it selectable in Schedule/Staff, edit/delete and cleanup.
- Keep existing full suite green; no `.skip`/`.only`; acceptance contract
  records exact test IDs/file names.

### P13-T4 Documentation, full gate, independent verification and release gate (AC-58)

- Update `README.md` (employee strip assigned-hours counter rules/format,
  single `Digipark Sydney` baseline location, manager add-location via
  Settings, migration note), `docs/CLOUDFLARE_DEPLOYMENT.md` (migration 007
  behavior/rollback forward-only note, updated bootstrap/provisioning
  baseline/live verification), `AGENTS.md` layout/migration note, and
  planning docs status after Independent Verifier PASS; no secrets.
- Full local validation at exact Phase 13 HEAD: `npm run db:reset`,
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
  `git diff --check`, `git status --short`.
- Zone 2 chain: Acceptance (red tests) → Implementer (green, local commit) →
  Independent Verifier read-only grading exact HEAD writing
  `.pipeline/verify-<short-sha>.md`; max 3 verify ⇄ fix rounds; then
  assessment-only PR-readiness PASS. Update ROADMAP/TASKS/MAP completion status
  only from verifier PASS.
- Release only after explicit Board release approval in Paperclip:
  merge/push verified HEAD to `main`; approved GitHub Actions pipeline gate +
  remote D1 migration 007 + Worker build/deploy `digipark` + smoke green;
  read-only D1 verification shows one `Digipark Sydney` location, 24 intact
  profiles, 0 orphans; live desktop hours counter and manager temporary
  location add/delete smoke pass and clean up.

## Phase 13 acceptance contract (adopted at /acceptance, 2026-12-28)

Phase 13 implements `SPEC.md` AC-56–AC-58 on branch
`factory/phase-13-hours-counter-digipark-sydney` (base `main` `b4091a3` +
RYA-95 planning commits `66e4cfe`/`31c9fa6`). The Acceptance Engineer authored
the red tests before implementation; `src/**`, `migrations/**` and the docs
below are owned by the Implementer (P13-T1..P13-T4). This contract pins exact
observable behaviour, selectors/data attributes, formatting/rounding, migration
007 semantics/fixtures, API schemas/statuses/error shapes, test inventory and
every superseded legacy two-location assertion. All API errors use the
consistent `{ "error": string }` JSON shape (`400`/`401`/`403`/`404`/`409`)
with no hashes, tokens, secrets or stack traces. No `.skip`/`.only`; do not
weaken assertions.

### AC-56 — desktop manager employee-strip assigned-hours counter

- **Pure helper `src/lib/schedule-hours.ts`** (required exports):
  - `computeAssignedPaidMinutes({ weekStart, shifts, locationId? })`:
    returns a plain object keyed by string employee id (`String(employeeId)`)
    for every employee with positive finite assigned paid minutes in the
    viewed week; absent key means `0`. Each shift record may expose
    `{ employeeId, date, durationMinutes, locationId, status }`.
    - includes only assigned shifts (`employeeId !== null` and not
      `undefined`), `date` within `weekStart..weekStart+6` inclusive
      (Monday–Sunday, string `YYYY-MM-DD`), and both draft and published
      statuses (caller supplies schedule shifts; open/unassigned excluded by
      `employeeId`), with finite `durationMinutes > 0`; `NaN`, `±Infinity`,
      `0`, negative or missing durations contribute zero and do not create a
      key;
    - when `locationId` is a non-null/non-undefined value, only shifts whose
      `locationId` equals it count; `null`/`undefined` means `All locations`
      (all locations);
    - sums paid minutes per employee over the week (including multiple shifts
      in the week) and does not round per shift; ignores any `q`/search text
      passed in the input;
    - leave/unavailable entries (no positive shift duration) contribute zero.
  - `formatAssignedHours(minutes)`: formats the employee's **total** paid
    minutes to hours rounded to the nearest `0.01` half-up
    (`Math.round(minutes * 100 / 60)` or equivalent) as
    `${(hundredths / 100).toFixed(2)} hrs`; non-finite/non-positive/non-number
    input formats as `0.00 hrs`.
  - Pinned exact examples: `0m → "0.00 hrs"`, `1m → "0.02 hrs"`,
    `2m → "0.03 hrs"`, `30m → "0.50 hrs"`, `40m → "0.67 hrs"`,
    `60m → "1.00 hrs"`, `450m → "7.50 hrs"`, `460m → "7.67 hrs"`,
    `540m → "9.00 hrs"`, `1000m → "16.67 hrs"`; two 1-minute shifts total
    `2m → "0.03 hrs"` (round total paid minutes, not per-shift).
  - Duration basis is the existing `ShiftRecord.durationMinutes`
    (`start-to-end span minus unpaid break`, matching schedule cost); no new
    cross-midnight/week-splitting logic; a shift belongs wholly to its
    `shifts.work_date`.
- **Desktop manager UI (`src/components/ScheduleClient.tsx`,
  `src/app/globals.css`):**
  - In the desktop manager left employee strip (≥768px, tested at 1280px),
    each active staff `[data-testid="employee-list-item"]` (inactive staff
    absent; drag-and-drop, full name and `data-employee-id` preserved) renders
    a visible counter inside that same item, inline right of the employee name
    on the same row:
    - `data-testid="employee-hours"` (exactly one render site in the desktop
      strip; optional `data-hours="<X.XX>"` numeric attribute allowed);
    - visible text exactly `<X.XX> hrs` (two decimals + `hrs` suffix), e.g.
      `0.00 hrs`, `1.00 hrs`, `7.50 hrs`, `7.67 hrs`, for **every** active
      employee including zero-hour employees;
    - `globals.css` styles the employee strip/counter with
      `font-variant-numeric: tabular-nums`; no horizontal overflow at 1280px.
  - Counters derive from the loaded schedule shifts and current `weekStart` /
    location filter, refresh via the existing schedule reload path immediately
    after drag/drop assignment, open-shift assignment, reassignment,
    edit/delete, publish, previous/next/today week navigation, week URL load
    and location filter change; employee search text does not change values.
  - Counters are consistent with weekly cost scope: draft + published assigned,
    location-scoped, open excluded; no new API response fields (manager or
    employee) and no new employee data/UI.
  - Employees (desktop/mobile) and manager mobile (day/week and accessible
    Assign employee dialog/pickers) show no `employee-hours` element/counter.
- **Acceptance test inventory AC-56:**
  - `tests/acceptance/ac-56-schedule-hours.test.mjs` (new): helper exports,
    formatting/rounding examples, zero/partial/multiple/out-of-week/draft+
    published/open/unassigned/leave/invalid-duration/location/search cases;
    schedule API no new fields + employee privacy; static `ScheduleClient` /
    `globals.css` render-site/tabular-nums checks.
  - `e2e/36-phase13-hours-counter.spec.ts` (new): desktop 1280px strip
    placement/same-row/right-of-name for all active staff including `0.00 hrs`,
    exact `0.00`/`1.00`/`7.50`/`7.67 hrs`, draft+published included,
    open/out-of-week/leave/unavailable excluded, temporary second location
    scoping (`All locations` vs selected), search ignored, week navigation,
    live drag assign/reassign/edit/delete/publish refresh, reload persistence,
    no overflow at 1280px, no counter on employee view/manager mobile/Assign
    dialog.

### AC-57 — single `Digipark Sydney` baseline, migration 007 and manager locations

- **Fresh local seed (`src/lib/seed.ts`, `npm run db:reset`):** exactly one
  `locations` row `{ id: 1, name: "Digipark Sydney", address: "1 Harbour
  Esplanade", state: "NSW" }`; no `Kestrel Pavilion`/`North Quay` location
  rows; business row remains `Kestrel Pavilion`, `Australia/Sydney`, `AUD`,
  `monday` (business name editable in Settings → Business); all 9 seeded staff
  profiles (Maya manager + 8 employees) have `primary_location_id = 1` and
  unchanged emails/roles/rates/areas/leave/employment types/start dates; six
  areas unchanged; `seedDatabaseIfEmpty` deterministic/idempotent (re-running
  no duplicates, no North Quay mention/legacy location assignments in
  `src/lib/seed.ts`).
- **Fresh production bootstrap (`src/lib/bootstrap.ts`):** creates business
  `Kestrel Pavilion` (`Australia/Sydney`, `AUD`, `monday`), exactly one
  `Digipark Sydney` location id 1 (`1 Harbour Esplanade`, `NSW`), the six areas
  in seed order/colours, and the single private manager attached to
  `primary_location_id = 1`/`area_id = 1`; no `North Quay`/second location;
  existing refusal/secret behavior unchanged.
- **Provisioning (`src/lib/provision-staff.ts`):** `REQUIRED_LOCATIONS` and
  `PROVISION_STAFF_MANIFEST` require `Digipark Sydney` for all 24 accounts (no
  `Kestrel Pavilion`/`North Quay` location requirements); preflight requires
  the business `Kestrel Pavilion`, `Digipark Sydney` baseline location and all
  six areas, accepts pre-existing custom locations, refuses legacy
  two-location baselines without `Digipark Sydney` with zero writes, attaches
  all 24 accounts to `Digipark Sydney` preserving exact emails/roles/names/
  areas/rates/dates/employment types, reuse, atomic batch/rollback, second-run
  conflict refusal and secret-free output.
- **Migration `migrations/007_phase13_location.sql`:** D1-compatible
  forward-only SQL (no `BEGIN`/`COMMIT`/`ROLLBACK`/`VACUUM`/`ATTACH`/`DETACH`/
  `PRAGMA`); contains no `INSERT` (inserts zero rows on fresh empty schema);
  identifies legacy `North Quay` and primary baseline (`Kestrel Pavilion` or
  already `Digipark Sydney`) by name; moves all references from legacy
  `North Quay` to the primary location across all five tables
  (`employee_profiles.primary_location_id`, `shifts.location_id`,
  `clock_sessions.location_id`, `timesheet_entries.location_id`,
  `shift_offers.target_location_id`); renames primary in place to
  `Digipark Sydney` preserving its id/address/state; deletes only legacy
  `North Quay` after refs move; preserves manager-created custom locations
  (id/name/address/state) and custom/baseline areas untouched; leaves
  non-location offer fields/employee targets intact; preserves row counts and
  FK integrity (`PRAGMA foreign_key_check` empty, zero orphan refs across all
  five tables); safe idempotent re-apply; applies cleanly via both raw
  `db.exec` and `splitSqlStatements` + D1 `batch` with identical state.
  - **Fixture matrix (`tests/acceptance/ac-57-migration-007.test.mjs`):**
    1. legacy DB built from migrations `001`–`006` with business, primary
       `Kestrel Pavilion` id 1 (non-default address `17 Legacy Esplanade`/
       state `WA` to prove preservation), `North Quay` id 2, custom location
       id 3 `Custom Venue`, custom area id 7 `Custom Area`, and rows in all
       five referencing tables referencing both primary (1), North Quay (2)
       and custom (3) where applicable; expects id 1 renamed `Digipark Sydney`
       with id/address/state preserved, id 2 deleted, custom id 3/area 7 and
       all refs moved to 1 or preserved at 3, counts/FKs intact, idempotent
       re-apply;
    2. same legacy fixture applied via split-statement D1 batch (≥2 statements)
       yields identical state;
    3. fresh DB (`001`–`006` only, 0 locations/areas) applying 007 inserts 0
       rows; fresh all-migrations DB records `007_phase13_location` and has 0
       locations/areas before seed/bootstrap;
    4. already-consolidated DB (`Digipark Sydney` id 1 `11 Existing
       Esplanade`/`NSW` + custom `Custom Venue` id 2 + custom area +
       references) is an unchanged safe no-op.
- **Manager location management regression (existing Settings → Locations,
  desktop + manager mobile 390px, no new UI required):**
  - **API contract unchanged:**
    - `GET /api/locations` — authenticated (`401 { error }` unauthenticated);
      `200 { "locations": [{ "id": int, "name": string, "address": string,
      "state": string }, ...] }` ordered by id; employee allowed (needed by
      pages).
    - `POST /api/locations` — manager only (`401` unauth, `403` employee);
      body exactly `{ name, address?, state? }` (unknown keys `400`); `name`
      trimmed non-empty max 120 (`400 { error }`), address/state optional
      trimmed strings max 200/50; success `201 { "location": { "id", "name",
      "address", "state" } }`; persists and appears in Schedule location
      filter and Staff primary-location select.
    - `PATCH /api/locations/{id}` — manager only; `id` positive integer
      (`400` invalid), missing location `404 { error }`; body any of
      `{ name, address, state }` (unknown keys `400`); invalid values `400`;
      success `200 { "location": { "id", "name", "address", "state" } }`.
    - `DELETE /api/locations/{id}` — manager only; invalid id `400`, missing
      `404`; unused location → `200 { "ok": true }`; in-use location (any
      `employee_profiles.primary_location_id` reference) → `409 { "error":
      string }` with no row/reference changes/orphans.
  - **Tests:** `tests/acceptance/ac-57-location-management.test.mjs` (new)
    route source/contract + store create/update/delete unused/refuse in-use
    without orphans, Settings UI wiring and Schedule/Staff `listLocations`
    consumers; `e2e/04-settings.spec.ts` updated baseline + existing CRUD;
    `e2e/36-phase13-hours-counter.spec.ts` new desktop + mobile manager
    Settings → Locations add/edit/delete, temporary location selectable in
    Schedule filter and Staff primary-location select, in-use delete rejected,
    cleanup restoring single `Digipark Sydney`; API RBAC 401/403 and `{ error }`
    shape verified in E2E.
- **Baseline test updates (no weakened/skipped assertions):**
  - `tests/acceptance/ac-01-seed.test.mjs`: `SEED_LOCATIONS` →
    `["Digipark Sydney"]`, location count 2→1, id 1/address/state/name and no
    legacy rows, all staff `location_name="Digipark Sydney"` +
    `primary_location_id=1`, repeated reset snapshot locations 1.
  - `tests/acceptance/ac-09-to-18-schema.test.mjs`,
    `ac-19-to-23-schema.test.mjs`, `ac-29-to-32-schema.test.mjs`: seeded
    locations count 2→1 plus `Digipark Sydney` name; upgrade snapshot
    locations 1.
  - `tests/acceptance/ac-24-to-28-schema.test.mjs`: seeded locations count
    2→1 plus `Digipark Sydney` name in both schema baseline and repeated
    `db:reset` determinism tests.
  - `tests/acceptance/ac-34-gate.test.mjs`: unchanged assertion
    `README`/business `Kestrel Pavilion` remains valid (business name
    unchanged); no location assertion superseded.
  - `tests/acceptance/ac-38-bootstrap-health.test.mjs`: bootstrap location
    count 2→1 and exact single `Digipark Sydney` id1/address/state + manager
    attached to location 1.
  - `tests/acceptance/ac-47-profile-security.test.mjs`: fixture two locations
    → single `Digipark Sydney` id 1 (profile security coverage unchanged).
  - `tests/acceptance/ac-49-provision-staff.test.mjs`: manifest all 24
    locations `Digipark Sydney`; baseline fixture default single `Digipark
    Sydney`; legacy two-location preflight refusal scenario added; local D1
    baseline single `Digipark Sydney` and after provisioning exactly one
    location with all 24 profiles on location 1. All existing reuse/rollback/
    conflict/secret assertions retained.
  - `tests/acceptance/ac-51-migration-006.test.mjs`: fresh DB assertions add
    0 locations and `007_phase13_location` recorded; legacy 001–005 fixture
    intentionally remains two-location legacy data for migrating 006 only.
  - `tests/acceptance/ac-52-area-management.test.mjs`: fixture location name
    → `Digipark Sydney` (store area coverage unchanged).
  - `tests/acceptance/ac-53-schedule-cost.test.mjs`: hardcoded location 2
    `North Quay` replaced by manager-created temporary second location
    `AC53 Temporary Site` via `store.createLocation`; location-scope cost
    assertions unchanged (message updated).
  - E2E fixtures/specs updated to single `Digipark Sydney` baseline:
    `e2e/support/env.ts` (`SEED_LOCATIONS`), `e2e/support/phase2.ts`
    (payload default `Digipark Sydney` + new temporary-location helpers),
    `e2e/support/phase3.ts` (manual entry default fallback `Digipark Sydney`),
    `e2e/01-seed-auth.spec.ts` (via `SEED_LOCATIONS`), `02-rbac.spec.ts`,
    `03-staff.spec.ts`, `04-settings.spec.ts` (baseline exact
    `["Digipark Sydney"]`), `09-schedule.spec.ts`, `10-calendar-availability`,
    `11-open-shifts-leave`, `12-offers-swaps`, `13-notifications`,
    `15-clock`, `16-employee-timesheets`, `17-manager-timesheets`,
    `18-phase3-rbac`, `19-phase3-contract-fix`, `26-dashboard`, `27-offline`,
    `29-deputy-ui-ux`, `31-phase8-home-clock-card`,
    `32-phase9-manager-mobile`, `33-phase10-manager-mobile-admin`,
    `34-phase11-account-security`, `35-phase12-schedule`. Every simple seeded
    location reference becomes `Digipark Sydney`; tests that genuinely need a
    second location (location filters/scoping: `09`, `16`, `17`, `32`, `33`,
    `35`) create a temporary location via manager API/UI using the new helper
    and clean it up afterward. Business-name prose/assertions `Kestrel
    Pavilion` (e.g. `e2e/support/phase5.ts` seeded news title) stay unchanged.
    New Playwright spec `e2e/36-phase13-hours-counter.spec.ts` added.

### AC-58 — docs, regression and release

- **Docs assertions (`tests/acceptance/ac-58-phase13-docs.test.mjs`, new):**
  README documents the desktop manager employee-strip assigned-hours counter
  (viewed Monday–Sunday week, paid start-to-end minus unpaid break, draft +
  published assigned, open/unassigned/leave excluded, location filter
  `All locations` vs selected, rounding nearest 0.01, two-decimal `X.XX hrs`
  with `hrs` suffix and `0.00`/`7.67 hrs` examples), single `Digipark Sydney`
  baseline (business remains `Kestrel Pavilion`) and managers adding locations
  in Settings → Locations, plus migration 007 note; `docs/CLOUDFLARE_DEPLOYMENT.md`
  documents migration `007_phase13_location.sql` behavior (legacy
  Kestrel Pavilion/North Quay consolidation, references moved across the five
  referencing tables, in-place rename preserving id/address/state, custom
  locations/areas preserved, safe fresh/already-migrated/idempotent, forward-
  only rollback guidance), updated fresh bootstrap and `provision:staff`
  `Digipark Sydney` baseline and live verification; `AGENTS.md` layout/
  migrations note mentions `007_phase13_location`; planning docs (SPEC AC-56..58,
  ROADMAP Phase 13, TASKS plan/contract, ANSWERS Q-016, MAP RYA-95) consistent;
  no secrets/credentials/scrypt hashes committed.
- New Node tests inventory: `ac-56-schedule-hours.test.mjs`,
  `ac-57-location-baseline.test.mjs` (seed, idempotent seed, fresh bootstrap,
  provisioning manifest/24-account attach/legacy refusal),
  `ac-57-migration-007.test.mjs`, `ac-57-location-management.test.mjs`,
  `ac-58-phase13-docs.test.mjs`; new Playwright spec
  `e2e/36-phase13-hours-counter.spec.ts` covers AC-56 UI + AC-57 UI; all
  existing updated baseline tests above remain covered.
- Manual/post-release checks (not automatable locally): read-only production
  D1 verification after Board-approved release migration 007 (one `Digipark
  Sydney` location, 24 intact profiles, zero orphaned location references),
  live manager 1280px hours counter/week/location smoke and live temporary
  location add/delete cleanup; subjective visual review of counter alignment/
  legibility.
- At the exact Phase 13 HEAD after implementation: `npm run db:reset`,
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
  `git diff --check`, `git status --short` pass; Independent Verifier PASS and
  assessment-only PR-readiness PASS; release only after explicit Board release
  approval per current policy.

### Phase 13 — Employee strip assigned-hours counter and single Digipark Sydney baseline (VERIFIED PASS)

- **Verified commit:** `8dfaaff994f3170c9938190d6e95b37afbe360b6` on
  `factory/phase-13-hours-counter-digipark-sydney` (base `main` `b4091a3`;
  planning commits `66e4cfe`/`31c9fa6`, acceptance contract + red tests
  `1b63b03`, implementation `8dfaaff`).
- **Independent Verifier evidence:** `.pipeline/verify-8dfaaff.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material findings, 0 open findings,
  2 non-blocking advisories A1–A2. Commands passed at exact HEAD: `git diff
  --check` (worktree and `31c9fa6..HEAD`), `npm run db:reset`, `npm run lint`,
  `npm run typecheck`, `npm test` (103/103), `npm run build`, `npm run gate`
  (103/103), `npm run build:worker`, `npm run test:e2e` (173/173 Chromium
  incl. all 4 `e2e/36-phase13-hours-counter.spec.ts` tests), targeted Phase 13
  Node specs (15/15), hygiene scan, and independent helper/seed/migration 007
  probes.
- **ACs verified:** AC-56 desktop manager employee-strip assigned-hours
  counter (`src/lib/schedule-hours.ts` + inline `employee-hours` right of each
  active employee name; viewed Monday–Sunday week, paid start-to-end minus
  unpaid break, draft + published assigned, location-filter scoped, search
  ignored, half-up nearest 0.01 → `0.00 hrs`/`1.00 hrs`/`7.50 hrs`/`7.67 hrs`,
  live refresh, no counter on employee/mobile/picker surfaces, no API field
  leaks, no 1280px overflow); AC-57 single `Digipark Sydney` baseline location
  in seed/bootstrap/`provision:staff` (business name stays `Kestrel Pavilion`,
  exact 24 accounts/refusal/atomicity/secret-free behavior), forward-only
  D1-compatible migration `007_phase13_location.sql` (renames primary in
  place preserving id/address/state, moves all five referencing tables from
  legacy `North Quay`, preserves custom locations/areas, fresh-empty zero
  rows, already-consolidated/idempotent no-op, `db.exec` + split-batch), and
  retained manager Settings → Locations add/edit/delete desktop + mobile
  regression with RBAC/error shapes; AC-58 docs (`README.md`,
  `docs/CLOUDFLARE_DEPLOYMENT.md`, `AGENTS.md`, planning docs) and cumulative
  AC-1..AC-55 regression with superseded two-location fixtures updated
  without weakening.
- **Tasks complete:** P13-T1, P13-T2, P13-T3, and P13-T4 (verified through
  RYA-96 → RYA-97 → RYA-98 PASS and released 2026-12-28).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** A1 — migration 007 identifies
  the primary/legacy baseline locations by name as pinned by the AC-57
  contract; a hypothetical production DB where the primary was renamed away
  from `Kestrel Pavilion` or already had a `Digipark Sydney` row alongside it
  could skip/misroute the rename (production D1 currently has the expected
  exact names, so non-blocking; migration stays idempotent/safe). A2 —
  `preflightBaseline` in `src/lib/provision-staff.ts` requires `Digipark
  Sydney` but does not reject an additional legacy-name row if
  `Digipark Sydney` is also present; the specified legacy two-location
  baseline is correctly refused with zero writes.
- **Release completed 2026-12-28:** Board approved release-gate interaction
  `be3feba2-2a19-4257-9c35-0bbe6141eebc` (accepted 2026-12-28T12:42:32Z).
  Verified HEAD `8dfaaff` plus docs PASS record `297941e` fast-forwarded into
  `main` (`b4091a3..297941e`) and pushed (docs-only commit rechecked with
  `npm test` 103/103). GitHub Actions run `52297571591` green — gate PASS
  (lint, typecheck, 103/103 Node tests, Next build), remote D1 migration
  `007_phase13_location` applied (`2026-12-28T12:46:22.554Z`), Worker
  build/deploy `digipark` PASS (`Current Version ID
  fcd19156-f746-4948-988f-65e460a94889`), `smoke:live` PASS for
  `https://digipark.digipark.workers.dev`.
  Read-only D1 verification (pre- and post-live probes, `.pipeline/
  live-phase13-d1-pre.json` and `.pipeline/live-phase13-d1-final.json`):
  migrations 001–007 recorded; exactly one location `(id 1, Digipark Sydney,
  1 Harbour Esplanade, NSW)` and legacy `Kestrel Pavilion`/`North Quay` rows
  gone; 24 users / 24 profiles exact manifest alignment (5 managers / 19
  employees, 0 mismatches, all `primary_location_id=1`); 6 default areas;
  0 shifts / 0 clock sessions / 0 timesheet entries / 0 shift offers; 0
  orphaned location references across all five referencing tables; sessions
  post-cleanup active 1 (pre-existing) / total 70.
  Live HTTP API smoke at `https://digipark.digipark.workers.dev` (20 checks,
  `.pipeline/live-phase13-api.log`): `/api/health` 200 exact JSON, `/login`
  200 no demo hint, manager `digipark@digipark.com.au` `Demo1234` login,
  `/api/locations` exactly one baseline `Digipark Sydney` id 1, `/api/areas`
  exact six default areas/colours, `/api/staff` 24 active staff all attached
  to location 1 (19 employees), manager temporary location POST 201 /
  invalid blank 400 / unknown field 400 / in-use baseline DELETE 409,
  unauthenticated GET 401, employee GET 200 / POST 403 with `{ error }`
  shapes, draft+published+temp-location+open+next-week temporary shifts,
  manager filtered schedule costs AUD with no hours API field, All locations
  includes temp-location shift, employee schedule omits costs/hours; all
  temporary shifts/location deleted, single baseline restored, smoke sessions
  logged out.
  Live UI smoke (22 checks, Chromium desktop 1280×800 + employee desktop +
  manager mobile 390×844, `.pipeline/live-phase13-ui.log`): manager login;
  all 24 active employee strip items show inline `X.XX hrs` counters with
  `employee-hours` right of name on same row (`data-hours="7.50"`, geometry
  same-row/inside item); Ryan draft 7h30m minus 30m break `7.50 hrs`, Aneeza
  published 1h `1.00 hrs`, all others `0.00 hrs`; search text ignored;
  temp-location filter shows only Ashley 09:00–17:00 minus 20m break
  `7.67 hrs`; All locations aggregates 7.67; Digipark filter restores;
  next-week view excludes current week and shows Ryan `8.00 hrs`; previous
  week + reload persistence; no horizontal overflow at 1280px; desktop
  Settings → Locations add new location persists/reloads, edits address, new
  location selectable in Schedule location filter + Add shift dialog + Staff
  primary-location select, in-use delete rejected 409 with alert and row
  retained, unused delete 200 removes row; employee desktop sees no
  counter/list/`data-hours` and no overflow; manager mobile 390 schedule sees
  no counter/list and no overflow, mobile Settings → Locations add/edit/delete
  works without overflow; cleanup restored exactly one `Digipark Sydney`
  location. Logs/probes under gitignored `.pipeline/live-phase13-*`.
  Remaining human follow-up: subjective visual review of counter alignment/
  legibility, keyboard and screen-reader behavior; advisories A1–A2
  non-blocking.

## RYA-99 pay category decisions (Board answers, 2026-12-30)

Board answers from Paperclip interaction `2bc7015d-7aac-4fd9-a4ed-7967243e966b`
on RYA-99 (recorded in `ANSWERS.md` Q-017). Before writing docs, the Factory
Lead inspected Staff hourly-rate fields/API/UI, Payroll global day multipliers/
payslip snapshot calculation, Schedule cost helpers/store/API, manager
navigation, seed/bootstrap/provisioning and migrations 001–007.

1. **Default names (`corrected_names`):** `Casual`, `Part-time(Employees)`
   (typo `employess` corrected), `Part-time(Managers)`.
2. **Rate fields (`normal_sunday_public_holiday`):** Normal (weekday; Saturday
   uses Normal), Sunday, Public holiday only; no separate Saturday or
   per-category overtime fields.
3. **Default rates (`casual_confirmed_others_zero`):** Casual
   `$33.05/$46.00/$72.00` Normal/Sunday/Public holiday; Part-time(Employees)
   and Part-time(Managers) `$0.00/$0.00/$0.00` placeholders.
4. **Payroll integration (`category_rates_drive_pay`):** assigned employees'
   category rates drive Payroll and Schedule cost directly instead of global
   day multipliers; global overtime threshold/multiplier applies on top of the
   day's category rate; super/PAYG unchanged; uncategorized staff keep current
   hourly rate × global multipliers behavior.
5. **Staff rate edits (`category_is_source_of_truth`):** category is source
   of truth for assigned staff Normal hourly rate; assigning sets/derives it,
   editing category updates all assigned immediately; Staff shows category
   and read-only/disabled derived rate; change means edit category or unassign;
   uncategorized staff keep editable rate.
6. **Membership (`one_category_per_employee`):** one category per employee;
   assigning elsewhere moves them; ticked list defines category membership
   (save can assign selected and unassign unticked).
7. **Initial assignment (`no_auto_assignment`):** seed/bootstrap/migration
   create categories only; all existing staff remain unassigned with unchanged
   hourly rates.
8. **Deletion (`delete_with_reassign_or_unassign`):** delete with confirmation;
   in-use requires replacement category or explicit unassign, atomic; last
   category cannot be deleted.
9. **Schedule cost (`use_category_day_rates`):** category day rates per shift
   day type (Public holiday > Sunday > Normal; Saturday = Normal); uncategorized
   keep existing normal-rate estimate.
10. **Page placement (`standalone_manager_page`):** standalone manager-only
    `/pay-categories` page linked in manager desktop nav + manager mobile
    drawer/menu; employee/unauth forbidden; works at 1280px and 390px.

## Phase 14 tasks (verified PASS at 13fdbc1 — released 2026-12-30)

Phase 14 implements AC-59–AC-63 on branch
`factory/phase-14-pay-categories` from `main` `be1fc01` + the RYA-99 planning
commits `bd9e9b2`/`97da1c2` + acceptance `a58bd2f` + implementation `906d6ec`
+ Board-approved test-only fixture corrections `13fdbc1`. Keep all AC-1–AC-58 behavior/tests green, updating any superseded
assertions (e.g. StaffRecord key lists, nav link sets, seed table counts)
without weakening or skipping. Acceptance Engineer adds the Phase 14
acceptance contract (pinned selectors/testids, exact API shapes/validation,
migration fixture matrix, payroll/schedule-cost goldens, test inventory)
before implementation.

### P14-T1 Pay category data model, defaults, seed/bootstrap and migration 008 (AC-59)

- `migrations/008_phase14_pay_categories.sql`: D1-compatible forward-only SQL
  (no `BEGIN`/`COMMIT`/`ROLLBACK`/`VACUUM`/`ATTACH`/`DETACH`/`PRAGMA`) that
  creates `pay_categories` (id PK AUTOINCREMENT, name TEXT NOT NULL COLLATE
  NOCASE UNIQUE, `normal_rate_cents`/`sunday_rate_cents`/
  `public_holiday_rate_cents` INTEGER NOT NULL CHECK >= 0, `created_at`/
  `updated_at` TEXT NOT NULL), adds nullable
  `employee_profiles.pay_category_id INTEGER REFERENCES pay_categories(id)`,
  creates an index on it, and inserts the three defaults with ids/order
  `Casual` (3305/4600/7200), `Part-time(Employees)` (0/0/0),
  `Part-time(Managers)` (0/0/0) only when a baseline business row exists and
  each name is absent. Fresh empty schema inserts zero categories; existing
  staff rows/rates/roles/areas/locations unchanged with null category;
  re-run-safe duplicate inserts; applies identically via `db.exec` and
  `splitSqlStatements` D1 batch.
- `src/lib/seed.ts`: seed the three default categories deterministically on
  fresh baseline (stable ids 1–3) and leave all seeded staff profiles
  `pay_category_id` NULL with existing rates/leave/etc unchanged; keep seed
  idempotent.
- `src/lib/bootstrap.ts`: fresh production baseline inserts the same three
  default categories and leaves the private manager profile unassigned with
  existing fields/rates unchanged; preserve refusal/atomicity behavior.
- `src/lib/provision-staff.ts` and related baseline checks remain compatible
  (existing/production migrated DB has defaults; manifest/profile inserts leave
  `pay_category_id` null; no rate changes, exact 24-account behavior/refusals/
  secret-free output retained).
- Update schema/store type definitions (`StaffRecord` gains
  `payCategoryId`/`payCategoryName`; `PayCategoryRecord`/write types; migration
  list docs) and any seed/schema/bootstrap tests asserting table counts or
  record shapes without weakening.
- Focused checks: `npm run db:reset`, `npm run typecheck`, targeted Node
  migration/seed/bootstrap tests.

### P14-T2 Manager-only pay-category API, mass assignment/delete and Staff sync (AC-60)

- Add store/API layer under `src/lib/` and `src/app/api/pay-categories/`:
  - `GET /api/pay-categories` (manager-only): list categories ordered by id
    with `assignedEmployeeCount`.
  - `POST /api/pay-categories` (manager-only): exact required body `{ name,
    normalRateCents, sundayRateCents, publicHolidayRateCents }`; reject
    unknown keys `400`; trim non-empty name ≤120 and non-negative integer
    cents (`400`); case-insensitive duplicate name `409`; return `201
    { payCategory }`.
  - `PATCH /api/pay-categories/{id}` (manager-only): partial allowed fields,
    unknown `400`, invalid id/value `400`, missing `404`, duplicate `409`;
    atomically update assigned staff `hourly_rate_cents` when Normal rate
    changes; return `200 { payCategory }`.
  - `PUT /api/pay-categories/{id}/employees` (manager-only): exact body `{
    employeeIds: number[] }`; validate positive existing staff profile ids
    (invalid/unknown `400`/`404`, no writes; duplicates handled per contract);
    single atomic batch makes submitted list exact membership: listed staff
    get `pay_category_id = id` (moving from other categories) and
    `hourly_rate_cents = category Normal rate`; omitted prior members become
    null category retaining last synced hourly rate; idempotent; return
    updated membership/count.
  - `DELETE /api/pay-categories/{id}` (manager-only): `?replacementCategoryId=
    <other>` reassigns affected staff atomically to replacement + its Normal
    rate then deletes; `?unassignEmployees=true` sets affected staff
    `pay_category_id` NULL retaining last synced rate then deletes; unused
    category needs neither; in-use without choice `409`; last remaining
    category `409`; invalid/same/missing replacement/conflicting option
    `400`/`404` with zero writes; success `{ ok: true, deletedCategoryId,
    replacementCategoryId, moved: { employeeCount } }`.
- All routes server-side manager RBAC (`401` unauth, `403` employee), `{ error }`
  shapes, parameterised SQL and `db.batch` atomicity; never trust client ids/
  rates/roles.
- Extend manager staff select/read model/API with `payCategoryId` and
  `payCategoryName`; `hourlyRateCents` reflects category Normal rate when
  assigned; `POST /api/staff` creates uncategorized staff as today; `PATCH
  /api/staff/{id}` preserves category-derived Normal rate and rejects a
  conflicting `hourlyRateCents` change for assigned staff (`409`/`400` with no
  writes) while allowing unrelated field edits/unchanged rate; `/api/profile`
  omits category/rate fields and employee responses never leak them.
- Focused checks: `npm run typecheck`, `npm run lint`, targeted Node API/store
  tests.

### P14-T3 Manager `/pay-categories` page, navigation and Staff UI (AC-61)

- Add `src/app/(app)/pay-categories/page.tsx` (`requireManagerPage`) and
  `src/components/PayCategoriesClient.tsx` (or equivalent pinned by contract):
  - Category list rows/cards showing name, formatted AUD Normal/Sunday/Public
    holiday hourly rates (e.g. `$33.05/hr`, `$46.00/hr`, `$72.00/hr`) and
    assigned employee count; stable selectors/testids for contract/E2E.
  - Create-category form (name + three dollar inputs converted to cents) and
    edit flow for existing categories including defaults; server error
    rendering in `role="alert"`, success `role="status"`, persistence across
    reload.
  - Delete confirmation dialog: shows affected employee count; for in-use
    category requires choosing replacement category or explicit "Leave
    employees unassigned" before confirm enabled; Cancel/Escape/backdrop sends
    no request; last category cannot be deleted (visible error); refresh list/
    counts after delete.
  - Per-category mass-assignment checklist of staff (visible name/email and
    current category context), pre-ticked for that category's members;
    saving sends one `PUT` employeeIds list, updates membership/counts/Staff
    state and persists across reload; API failure retains prior state and
    shows alert.
  - Accessible labels, keyboard/focus-visible, Escape dialog close, ≥40px
    mobile touch targets, no horizontal overflow at 1280px or 390px; clean
    manager desktop and manager mobile Deputy styling consistent with app.
- `src/components/AppShell.tsx`: add **Pay Categories** link to manager
  desktop navigation and manager mobile account drawer/menu plus mobile
  topbar route title/back behavior for `/pay-categories`; employee nav shows
  no link and employees/unauth redirect as required by AC-61.
- `src/components/StaffClient.tsx` (+ Staff page/server if needed): display
  assigned category name and derived Normal hourly rate; disable/read-only
  hourly-rate input for assigned staff with guidance to edit category or
  unassign; keep uncategorized editable rate flow and existing staff CRUD
  behavior intact.
- Update CSS in `src/app/globals.css` as needed for responsive accessible
  category forms/checklist/dialog without regressing existing pages.
- Focused checks: `npm run lint`, `npm run typecheck`, targeted Playwright
  spec and existing staff/settings/nav E2E regression.

### P14-T4 Category day rates in Schedule cost and Payroll (AC-62)

- Schedule cost: extend pure helper (`src/lib/schedule-cost.ts`) and
  `src/lib/schedule-store.ts` manager schedule cost loading to resolve each
  assigned employee's category day rate (Public holiday date from
  `public_holidays` > Sunday > weekday/Saturday Normal; uncategorized uses
  existing `hourly_rate_cents` normal estimate). Keep per-shift
  `Math.round(durationMinutes × dayRateCents / 60)`, daily/weekly sums,
  draft+published assigned only, open excluded, location filter applied,
  search ignored, API `costs` shape unchanged; category Normal-rate edits sync
  hourly rate and Sunday/PH edits reflect on next schedule load; employee
  schedule responses still omit costs/rates/category data.
- Payroll calculation: extend pure `src/lib/payroll.ts` (`calculatePayslip`/
  types) and `src/lib/payroll-store.ts` draft preview/finalise paths to accept
  optional category day rates for assigned employees: effective day rate =
  Public holiday rate > Sunday rate > Normal rate (Saturday = Normal);
  ordinary pay = `roundHalfUpRatio(ordinaryMinutes × dayRateCents, 60)`;
  overtime pay = `roundHalfUpRatio(overtimeMinutes × dayRateCents ×
  overtimeMultiplierBps, 60 × 10000)`; super/PAYG unchanged; payslip day lines
  record the effective day rate; uncategorized employees keep existing
  multipliers and golden calculations (`$30/hr`, weekday 9h OT, Sunday, PH).
  Draft previews recompute current category rates; finalised payslips remain
  immutable snapshots; existing payslip/CSV/manager/employee flows and RBAC
  remain intact.
- Add Node unit/integration goldens for Casual 3305/4600/7200: 8h weekday
  `$264.40` ordinary, 8h Sunday `$368.00`, 8h public holiday `$576.00`, 9h
  weekday `$264.40` ordinary + `$49.58` overtime (1.5× default half-up);
  schedule cost Sunday/PH/Saturday/uncategorized/location/search/rounding.
- Focused checks: `npm run typecheck`, targeted Node payroll/schedule-cost/
  schedule/payroll-store tests.

### P14-T5 Tests, docs, full gate, independent verification and release gate (AC-63)

- Node acceptance tests: seed/bootstrap/migration 008 matrix (legacy DB with
  business/staff/custom data -> table/column/defaults only, rates unchanged,
  staff unassigned; fresh empty zero categories; split-statement D1 path;
  duplicate insert safety; seed/bootstrap exact names/rates/unassigned/
  idempotent), pay-category API RBAC/validation/CRUD/duplicate/assignment/
  move/unassign/delete replacement/unassign/last-category/atomicity/Staff sync
  rejection, schedule-cost and payroll day-rate goldens + uncategorized
  regression, docs assertions.
- Playwright spec (e.g. `e2e/37-phase14-pay-categories.spec.ts`): manager
  desktop 1280px + manager mobile 390px `/pay-categories` list/format,
  create/edit/delete (replacement, unassign, cancel/Escape, last-category
  error, API failure alert), mass-assign tick/uncheck/save/move/persist,
  Staff category/derived read-only rate vs uncategorized editable rate,
  Schedule Sunday/public-holiday cost with category rates, Payroll draft
  preview category rates, employee/unauthenticated RBAC, no overflow; update
  existing superseded tests/fixtures without weakening or `.skip`/`.only`.
- Update `README.md` (Pay Categories workflow/rates/defaults/mass assignment/
  deletion, Staff/Schedule cost/Payroll behavior, migration 008 note),
  `docs/CLOUDFLARE_DEPLOYMENT.md` (migration 008 behavior/fresh-empty/existing
  baseline/forward-only rollback, bootstrap/provisioning/live verification),
  `AGENTS.md` layout/migration notes; update planning docs status only after
  Independent Verifier PASS; no secrets/credentials/generated DB files.
- Full local validation at exact Phase 14 HEAD: `npm run db:reset`,
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
  `git diff --check`, `git status --short`.
- Zone 2 chain: Acceptance (red tests) → Implementer (green, local commit) →
  Independent Verifier read-only grading exact HEAD writing
  `.pipeline/verify-<short-sha>.md`; max 3 verify ⇄ fix rounds; assessment-
  only PR-readiness PASS. Release only after explicit Board release approval:
  merge/push verified HEAD to `main`; approved GitHub Actions pipeline gate +
  remote D1 migration 008 + Worker build/deploy `digipark` + smoke green;
  read-only D1 verification confirms three default categories exact rates and
  24 existing staff unassigned/unchanged hourly rates; live desktop/mobile
  Pay Categories create/edit/assign/delete and Schedule cost/payroll preview
  smoke pass and clean up.

## Phase 14 acceptance contract (adopted at /acceptance, 2026-12-30)

Phase 14 (RYA-100 -> Implementer -> Independent Verifier; parent RYA-99)
encodes AC-59, AC-60, AC-61, AC-62 and AC-63 on phase branch
`factory/phase-14-pay-categories` from planning commit `bd9e9b2` (`main`
`be1fc01`). `src/**` and `migrations/**` remain at `bd9e9b2` in the acceptance
commit; only red tests, this contract and superseded legacy assertions are
committed. No production feature code is implemented by acceptance. All
AC-1..AC-58 behavior/tests remain green unless explicitly superseded below.

### Pinned files

- Migration: `migrations/008_phase14_pay_categories.sql`.
- Pure helpers: `src/lib/schedule-cost.ts`, `src/lib/payroll.ts` (extended
  additively; existing exports/signatures remain valid).
- Store: `src/lib/pay-categories-store.ts` exporting
  `listPayCategories`, `createPayCategory`, `updatePayCategory`,
  `assignPayCategoryEmployees`, `deletePayCategory`; Staff sync in
  `src/lib/store.ts` (`StaffRecord` gains `payCategoryId: number | null` and
  `payCategoryName: string | null`); schedule/payroll integration in
  `src/lib/schedule-store.ts` and `src/lib/payroll-store.ts`.
- API routes: `src/app/api/pay-categories/route.ts`,
  `src/app/api/pay-categories/[id]/route.ts`,
  `src/app/api/pay-categories/[id]/employees/route.ts`; existing
  `src/app/api/staff*` and `src/app/api/profile/route.ts` updated per AC-60.
- UI: `src/app/(app)/pay-categories/page.tsx` (+ `PayCategoriesClient.tsx` or
  equivalent), `src/components/AppShell.tsx` manager nav/drawer/topbar,
  `src/components/StaffClient.tsx`; existing Schedule/Payroll clients gain no
  new API shape beyond AC-62 behavior.
- Seed/bootstrap: `src/lib/seed.ts` and `src/lib/bootstrap.ts` insert the
  three default categories while leaving every profile unassigned.

### AC-59 data model, migration 008, seed, bootstrap and provisioning

**`pay_categories` schema (exact):**
`id INTEGER PRIMARY KEY AUTOINCREMENT`; `name TEXT NOT NULL COLLATE NOCASE
UNIQUE`; `normal_rate_cents INTEGER NOT NULL CHECK (normal_rate_cents >= 0)`;
`sunday_rate_cents INTEGER NOT NULL CHECK (sunday_rate_cents >= 0)`;
`public_holiday_rate_cents INTEGER NOT NULL CHECK (public_holiday_rate_cents
>= 0)`; `created_at TEXT NOT NULL`; `updated_at TEXT NOT NULL`.
`employee_profiles` gains nullable `pay_category_id INTEGER REFERENCES
pay_categories(id)` and an index on `pay_category_id`.

**Default categories (exact order/ids on empty table):**
1. `Casual` — `3305/4600/7200` (Normal/Sunday/Public holiday cents).
2. `Part-time(Employees)` — `0/0/0`.
3. `Part-time(Managers)` — `0/0/0`.

**Migration 008 fixture matrix (all pinned by
`tests/acceptance/ac-59-migration-008.test.mjs`):**
- D1-compatible forward-only SQL; no `BEGIN`/`COMMIT`/`ROLLBACK`/`VACUUM`/
  `ATTACH`/`DETACH`/`PRAGMA`.
- Legacy DB (migrations 001..007 + business, baseline/custom locations and
  areas, users/profiles with varied roles/rates/leave, shifts, clock sessions,
  timesheets): after 008 exactly the three defaults exist in id order; every
  existing profile keeps every prior field/rate/role/area/location and has
  `pay_category_id IS NULL`; `PRAGMA foreign_key_check` empty; duplicate
  case-insensitive category name and negative rates are rejected by
  constraints.
- Fresh empty schema (migrations 001..007, zero rows): 008 creates
  table/column/index and inserts **zero** category rows. A fresh all-migrations
  DB records `008_phase14_pay_categories` and has zero categories before
  seed/bootstrap.
- Existing pre-created `pay_categories` row (e.g. custom `Casual` 9000/9100/
  9200) plus baseline business: 008 preserves the row untouched and inserts
  only missing default names; re-executing the three guarded `INSERT`
  statements never duplicates or overwrites rows.
- Default inserts are guarded by `EXISTS (SELECT 1 FROM business)` and
  `NOT EXISTS (SELECT 1 FROM pay_categories WHERE lower(name) = ...)`.
- Identical state via `db.exec` and via `splitSqlStatements` + async
  `db.batch` (at least 6 statements).

**Seed/bootstrap/provisioning (pinned by
`tests/acceptance/ac-59-pay-categories-data.test.mjs`):**
- `npm run db:reset` (isolated `DATABASE_PATH`) produces exactly the three
  defaults in order with non-empty timestamps; all 9 seeded profiles have
  `pay_category_id NULL`, unchanged rates/roles/areas/locations/leave, and
  sample shifts remain. Repeated reset and direct `seedDatabaseIfEmpty` are
  deterministic/idempotent; no auto-assignment by employment type or role.
- `bootstrapProductionManager` on a fresh migrated DB (008 inserted zero on
  empty schema) creates business 1, Digipark Sydney location 1, six areas,
  private manager and the same three defaults in its atomic batch; manager
  profile `pay_category_id NULL`, full-time, Manager/Supervisor, rate 0,
  20/10 leave, start date; second run refuses without changes; a mid-batch
  trigger failure rolls back business/locations/areas/users/profiles **and**
  categories.
- `provisionStaffAccounts` on a simulated production baseline (001..007 +
  baseline rows + migration 008 defaults) keeps exact 24/5/19/22/2 result,
  all 24 profiles unassigned with manifest rates unchanged (Ryan 3305, others
  0), categories byte-identical before/after, secret-free result, second-run
  refusal with zero changes, and atomic rollback preserving categories/
  profiles/sessions on a failing batch.

### AC-60 manager-only pay-category API, store and Staff sync

**Common rules:** all routes manager-only server-side — unauthenticated `401
{ error }`, employee `403 { error }`; consistent `{ error }` JSON bodies with
no stack/hash/token leaks; parameterised SQL via async layer; multi-row
mutations in one atomic `db.batch` with zero partial writes; JSON body must
be an object, unknown keys `400`; all validation failures write nothing.

**PayCategory JSON object (exact keys):** `{ id, name, normalRateCents,
sundayRateCents, publicHolidayRateCents, assignedEmployeeCount }` (integers
for id/rates/count; non-negative; `assignedEmployeeCount` is current staff
count). Store functions return this exact shape; list responses order by id.

**Store API (`src/lib/pay-categories-store.ts`):**
- `listPayCategories(): Promise<PayCategory[]>`
- `createPayCategory({ name, normalRateCents, sundayRateCents,
  publicHolidayRateCents }): Promise<PayCategory>`
- `updatePayCategory(id, { name?, normalRateCents?, sundayRateCents?,
  publicHolidayRateCents? }): Promise<PayCategory>`
- `assignPayCategoryEmployees(id, employeeIds: number[]): Promise<{ ok: true,
  payCategory: PayCategory, employeeIds: number[] }>`
- `deletePayCategory(id, options?: { replacementCategoryId?: number,
  unassignEmployees?: boolean }): Promise<{ ok: true, deletedCategoryId:
  number, replacementCategoryId: number | null, moved: { employeeCount:
  number } }>`
Store read/write functions also enforce name/cents validation (`ApiError`
status 400) and missing/duplicate statuses (404/409) so direct store use
cannot bypass the API rules. Errors are `ApiError` with numeric `status`.

**Routes:**
- `GET /api/pay-categories` -> `200 { payCategories: PayCategory[] }` ordered
  by id; defaults show 0 assigned initially.
- `POST /api/pay-categories` accepts exactly `{ name, normalRateCents,
  sundayRateCents, publicHolidayRateCents }` (all required; unknown key `400`;
  non-object/invalid JSON `400`). `name` must be string, trimmed non-empty,
  length <=120 (stored trimmed); rates must be JSON numbers that are finite
  safe integers >=0 (negative/fractional/string/null/boolean/unsafe/NaN not
  possible in JSON -> `400`). Case-insensitive duplicate of any existing name
  (including defaults) -> `409 { error }`. Success `201 { payCategory }`
  (`assignedEmployeeCount: 0`).
- `PATCH /api/pay-categories/{id}`: invalid id -> `400`; missing -> `404`;
  body object with any subset (including `{}` no-op) of the four fields;
  unknown keys `400`; same field validation; duplicate name of another
  category case-insensitive -> `409`; success `200 { payCategory }`. When
  `normalRateCents` changes, every currently assigned employee's
  `hourly_rate_cents` is updated to the new Normal rate in the same atomic
  batch; Sunday/Public-holiday-only changes never touch staff
  `hourly_rate_cents`; a failed update (including duplicate name + rate in one
  request) changes neither category nor staff.
- `PUT /api/pay-categories/{id}/employees`: invalid id `400`; missing `404`;
  accepts exactly `{ employeeIds: number[] }` (unknown keys/missing/non-array
  `400`). Each entry must be a safe integer >0 identifying an existing user
  with an `employee_profiles` row (active or inactive allowed); duplicates are
  accepted and deduplicated; invalid/unknown ids -> `400` with zero writes.
  In one atomic batch: listed employees get `pay_category_id = id` (moving
  from any other category) and `hourly_rate_cents = category Normal rate`;
  employees previously in this category but omitted get `pay_category_id =
  NULL` while retaining their existing `hourly_rate_cents` (last synced);
  employees in other categories not listed are untouched. Re-submitting the
  same list is idempotent. Success `200 { ok: true, payCategory: PayCategory,
  employeeIds: number[] }` with `employeeIds` sorted ascending deduplicated
  current membership. Failure leaves no partial writes.
- `DELETE /api/pay-categories/{id}`: invalid id `400`; missing `404`.
  Query `replacementCategoryId` must be a positive integer if present
  (malformed/<1/fractional `400`), must differ from target (`400`), must name
  an existing category (`404`); `unassignEmployees` accepts absent/`true`/
  `false` (other values `400`). Supplying both replacement and
  `unassignEmployees=true` -> `400` conflict; `unassignEmployees=false` is
  treated as absent. Last remaining category (total count 1) -> `409` with
  zero writes regardless of options. In-use category with neither option ->
  `409` with zero writes. In-use with `replacementCategoryId=<other>`: one
  atomic batch moves its staff to the replacement (`pay_category_id = other`,
  `hourly_rate_cents = replacement Normal rate`) and deletes the category.
  In-use with `unassignEmployees=true`: one atomic batch sets its staff
  `pay_category_id = NULL` retaining their last synced `hourly_rate_cents`
  and deletes. Unused category deletes with no option (valid options accepted
  with moved 0). Success `200 { ok: true, deletedCategoryId,
  replacementCategoryId: number | null, moved: { employeeCount: number } }`
  (`replacementCategoryId` is the replacement id or null for unassign/unused;
  `employeeCount` is the number of affected staff moved/unassigned). A failed
  batch rolls back both staff changes and deletion.

**Staff API integration (pinned in `src/lib/store.ts` + e2e):**
- Manager `GET /api/staff` and `GET /api/staff/{id}` records include existing
  `StaffRecord` fields plus `payCategoryId: number | null` and
  `payCategoryName: string | null`; `hourlyRateCents` is the stored profile
  rate, kept equal to the assigned category Normal rate (including after
  category rate edits). Uncategorized staff expose null category fields and
  their editable individual rate.
- `POST /api/staff` keeps its existing allow-list (no category fields accepted;
  unknown fields `400`), creates uncategorized staff (`pay_category_id NULL`)
  with submitted individual rate; blank last names/`Demo1234` default remain
  unchanged.
- `PATCH /api/staff/{id}` keeps its existing allow-list (no category fields
  accepted). For assigned staff, omitting `hourlyRateCents` or sending the
  current derived category Normal rate updates other fields normally and
  preserves the category/derived rate; sending any different
  `hourlyRateCents` rejects `409 { error }` with zero writes (validated in the
  store so direct store updates cannot bypass). Uncategorized staff continue
  editable rate updates/validation. `PATCH /api/profile` remains limited to
  preferredName/phone.
- `/api/profile` GET/PATCH omits `hourlyRateCents`, `payCategoryId` and
  `payCategoryName` for all roles (no category/rate data); employee
  schedule/calendar/shift responses never expose costs, rates, category
  fields or category rate names; employee `/api/payroll/payslips` remains
  own-only.

### AC-61 `/pay-categories` UI, navigation and Staff UI

**Access/RBAC/navigation:** `/pay-categories` server-protected with
`requireManagerPage` (unauthenticated redirect `/login`, employee redirect
`/home`); manager desktop `Primary navigation` gains link accessible name
`Pay Categories` href `/pay-categories`; manager mobile account drawer gains
link accessible name `Pay Categories` href `/pay-categories`; manager mobile
topbar title for `/pay-categories` is `Pay Categories` with a `Back` link
(>=40px). Employee desktop/mobile nav shows no Pay Categories link. Existing
manager routes/links remain intact. No horizontal overflow at 1280px or
390px; primary mobile controls >=40px; visible labels, focus-visible,
accessible names, keyboard operable.

**Pinned selectors/roles/labels:**
- Root `[data-testid="pay-categories-page"]`, heading `h1` accessible name
  `Pay Categories`.
- List `[data-testid="pay-categories-list"]`; each visible row
  `[data-testid="pay-category-row"][data-category-id][data-category-name]`
  (ordered by id) containing:
  - `[data-testid="pay-category-name"]` exact category name;
  - visible labels `Normal`, `Sunday`, `Public holiday`;
  - `[data-testid="pay-category-normal-rate"]` text exact `$33.05/hr`,
    `$0.00/hr`, etc (`$<dollars>.<2 decimals>/hr`, comma thousands if any);
  - `[data-testid="pay-category-sunday-rate"]` e.g. `$46.00/hr`;
  - `[data-testid="pay-category-public-holiday-rate"]` e.g. `$72.00/hr`;
  - `[data-testid="pay-category-assigned-count"]` exact text
    `<n> assigned`;
  - buttons accessible names `Edit <CategoryName>`,
    `Delete <CategoryName>`, `Assign employees to <CategoryName>`.
- Create trigger button accessible name `Add pay category`. Create/edit form
  container `[data-testid="pay-category-form"]` with labelled inputs `Name`,
  `Normal rate (AUD/hr)`, `Sunday rate (AUD/hr)`, `Public holiday rate
  (AUD/hr)` (dollar strings converted to integer cents) and buttons `Save
  category`, `Cancel`. Add form heading/title `Add pay category`; edit form
  title `Edit pay category` (may include category name), prefilled with
  current name and 2-decimal dollar values. Cancel closes with no request;
  saving POST/PATCH persists and closes; success shows visible `role="status"`
  matching `/saved|updated/i`; API/network failure shows visible
  `role="alert"` with error/network copy, keeps form open/values and rows
  unchanged.
- Delete dialog uses accessible modal (`role="dialog"`, `aria-modal="true"`,
  accessible name `Delete pay category` or `Delete <CategoryName>`; pinned
  testid `delete-pay-category-dialog`), overlay backdrop `.hl-overlay`.
  Contains `[data-testid="delete-affected-count"]` text `<n> assigned
  employee`/`<n> assigned employees` (0 -> `0 assigned employees`). For in-use
  category: labelled select `Replacement category` (placeholder option empty
  value; each other category option value its id/name; option
  `Leave employees unassigned` value `unassign`) and confirm button
  accessible name `Delete category` (pinned testid
  `confirm-delete-category`) disabled until a non-empty choice is selected.
  For unused category (`0 assigned`) confirm is enabled with no choice needed.
  Cancel button `Cancel`; Escape and clicking the `.hl-overlay` backdrop close
  with zero request. Confirm sends `DELETE /api/pay-categories/{id}` with
  `?replacementCategoryId=<id>` for a chosen replacement or
  `?unassignEmployees=true` for `unassign` (no query for unused). Success
  removes row, refreshes counts/list and shows `role="status"`; failure keeps
  dialog/row and shows `role="alert"` (including last-category `409`).
- Mass-assignment panel `[data-testid="mass-assignment-panel"]
  [data-category-id="<id>"]` opens toggled by `Assign employees to
  <CategoryName>`; list `[data-testid="mass-assignment-list"]` contains every
  staff returned by `GET /api/staff` ordered by id, each row
  `[data-testid="mass-assignment-row"][data-employee-id]` with visible
  `[data-testid="mass-assignment-employee"]` trimmed name,
  `[data-testid="mass-assignment-email"]` email,
  `[data-testid="mass-assignment-current-category"]` current category name or
  `Unassigned`, and checkbox `[data-testid="assign-employee-checkbox"]` with
  accessible name `Assign <FullName> (<email>)`; pre-ticked iff employee
  belongs to this category. Buttons `Save assignments` (sends one `PUT
  /api/pay-categories/{id}/employees` with sorted checked ids) and `Cancel`
  (closes panel, no request). Success updates counts/rows/membership, shows
  `role="status"` matching `/saved|updated/i`, persists on reload; moving
  between categories reassigns and updates old/new counts; unchecking saves
  unassignment. API/network failure shows visible `role="alert"`, leaves
  persisted list/counts/membership unchanged, keeps panel open with editable
  selection.
- Staff page: each staff row/card shows `[data-testid="staff-category"]`
  with assigned category name or `Unassigned`. Edit form shows
  `[data-testid="staff-assigned-category"]` and
  `[data-testid="staff-rate-category-guidance"]` guidance (`controlled by
  category` / edit category or unassign). For assigned staff the existing
  `Hourly rate (AUD)` input (`#staff-hourly-rate`) is `disabled` and
  `readOnly` displaying the derived Normal rate (e.g. `33.05`); saving
  unrelated edits persists without changing category/rate. Uncategorized
  staff keep the input enabled/editable and normal save flow; new staff are
  created `Unassigned`.

### AC-62 Schedule cost and Payroll category day rates

**Pure `schedule-cost.ts` extension:** `ScheduleCostInputShift` unchanged;
`computeScheduleCosts` accepts optional `categoryRatesByEmployeeId:
Record<string | number, { normalRateCents, sundayRateCents,
publicHolidayRateCents } | null | undefined>` and optional `publicHolidays:
string[]` in addition to existing `weekStart`, `shifts`,
`hourlyRatesByEmployeeId`. For an assigned shift whose employee has a
non-null category entry, effective day rate = `publicHolidayRateCents` when
the shift date is in `publicHolidays`; else `sundayRateCents` on UTC calendar
Sunday; else `normalRateCents` (weekday and Saturday). Uncategorized/missing
category entry uses `hourlyRatesByEmployeeId` normal rate for every day.
Per-shift cost remains `Math.round(durationMinutes * dayRateCents / 60)`
(positive half-up); daily = sum of shifts on date; weekly = sum of seven
daily totals; open/null employee excluded; same returned `{ currency: "AUD",
dailyCents, weeklyCents }` shape with all seven dates.

**Schedule store/API/UI:** manager `listSchedule`/`GET /api/schedule` loads
category rates joined from `pay_categories` and configured `public_holidays`
dates and feeds the pure helper (draft + published assigned included, open
excluded, week/date scope, location filter scoped, search/employeeId/areaId
display filters ignored, costs shape unchanged, category rate edits visible on
next load); uncategorized staff keep existing base normal-rate estimate every
day. Employee schedule/calendar/shift responses omit `costs`, all cost/rate/
category fields. Existing desktop `day-cost`/`weekly-cost` and mobile
`mobile-daily-cost`/`weekly-cost` displays render API costs.

**Pure `payroll.ts` extension:** `calculatePayslip` accepts optional
`categoryRates?: { normalRateCents, sundayRateCents, publicHolidayRateCents }
| null`. With non-null `categoryRates`, day type is resolved by
`classifyDayType(workDate, publicHolidays)` (public holiday > Saturday >
Sunday > weekday) and effective category day rate = `publicHolidayRateCents`
for public holiday, `sundayRateCents` for Sunday, `normalRateCents` for
Saturday and weekday. Ordinary/overtime minutes use existing threshold
(default 480m). Ordinary pay = `roundHalfUpRatio(ordinaryMinutes *
dayRateCents, 60)`; overtime pay = `roundHalfUpRatio(overtimeMinutes *
dayRateCents * overtimeMultiplierBps, 60 * 10000)` using the settings
overtime multiplier (default 15000 = 1.5x) and ignoring global day
multipliers. Super/PAYG/adjustments/net rules unchanged. Uncategorized
(`categoryRates` absent/null) keeps existing hourlyRateCents × global day
multiplier behavior and golden outputs. `PayslipDay` object shape stays
`{ workDate, dayType, minutes, ordinaryMinutes, overtimeMinutes,
ordinaryPayCents, overtimePayCents }` (no added fields; legacy exact-shape
tests remain green). Category goldens: Casual 3305/4600/7200 8h weekday =
`26440` ($264.40) ordinary; 8h Saturday = `26440` (Normal); 8h Sunday =
`36800` ($368.00); 8h public holiday = `57600` ($576.00); 9h weekday =
`26440` ordinary + `4958` ($49.58) overtime (60m × 3305 × 1.5, half-up);
Sunday/PH priority rate; custom overtime threshold/multiplier applies on top
of category day rate. Uncategorized $30/hr regression: weekday 8h `24000`,
weekday 9h `24000 + 4500`, Saturday 8h `30000`, Sunday 8h `36000`, PH 8h
`60000`; existing golden tests unchanged.

**Payroll store/UI/finalise:** draft previews (`getPayRunDetail`/`listPayRuns`)
join each employee's assigned category rates and recompute current rates on
every draft load/recalculate (no stale caching); uncategorized use existing
multipliers. Finalisation freezes immutable payslips/snapshots; later category
rate edits never change finalised run/payslip amounts or lines. `payslip_lines`
ordinary/overtime rows for category-assigned employees record the effective
day rate in `hourly_rate_cents` (e.g. 3400 weekday, 7500 PH, 4800 Sunday) and
`day_multiplier_bps = 10000`; overtime rows also record
`overtime_multiplier_bps = settings.overtimeMultiplierBps`; payslip
`hourly_rate_cents` snapshots the employee's Normal rate at finalise.
Uncategorized payslip lines keep existing hourly rate + global day multiplier
recording. Existing CSV export, payslip views, manager/employee RBAC, draft
delete/recalculate/finalise and claim flows remain intact.

### Test inventory (mapped to ACs)

New Node acceptance tests:
- `tests/acceptance/ac-59-pay-categories-data.test.mjs` — AC-59 seed defaults
  and unassigned/unchanged staff + idempotency; fresh bootstrap defaults/
  unassigned/refusal/atomic rollback; provision compatibility/rates/refusal/
  atomic rollback on a migrated production baseline.
- `tests/acceptance/ac-59-migration-008.test.mjs` — AC-59 schema/constraints,
  legacy fixture preservation, fresh-empty zero rows, duplicate guards/
  pre-existing category preservation, `db.exec` vs split-statement D1 batch
  equivalence.
- `tests/acceptance/ac-60-pay-categories-api.test.mjs` — AC-60 route source
  contract (RBAC/allow-lists/validation/status/shape/parameterised store),
  store CRUD/validation/duplicate/Normal-rate sync, exact mass assignment/
  move/unassign/idempotence/atomic rollback, delete replacement/unassign/
  unused/in-use/last-category/validation/atomic rollback, Staff store
  sync/rejection/unrelated edits.
- `tests/acceptance/ac-62-category-rates.test.mjs` — AC-62 schedule-cost pure
  category day rates/rounding/PH>SUN>Normal/uncategorized fallback; schedule
  store DB integration/holidays/location/search/rate edits/employee privacy;
  payroll pure Casual goldens/overtime/custom multiplier/rounding/PH
  priority/uncategorized regression; payroll store draft recompute/finalise
  snapshot/payslip lines/CSV list/uncategorized regression.
- `tests/acceptance/ac-63-phase14-docs.test.mjs` — AC-63 README/runbook/AGENTS/
  planning docs assertions, migration 008/index docs, no secrets/hashes/
  generated DB files.

New Playwright spec `e2e/37-phase14-pay-categories.spec.ts` (AC-60/61/62 UI +
HTTP API):
1. HTTP API contract/RBAC: unauth 401 and employee 403 `{ error }` on all
   pay-category routes; GET defaults/order/shape; create validation exact
   required/unknown/name/rate cases, duplicate 409, 201; PATCH partial/
   unknown/missing/duplicate/normal-rate sync vs Sunday/PH no-sync; PUT
   membership validation/move/unassign/reject atomically; DELETE in-use 409/
   replacement/unassign/unused/last-category 409/conflicting/invalid with zero
   writes and exact success shape; Staff API fields/sync/conflicting PATCH 409
   and `/api/profile` omission of rate/category fields; employee responses
   omit category/rate/cost.
2. Manager desktop 1280px `/pay-categories`: nav link, page list/rates
   formatting `$33.05/hr`/`$46.00/hr`/`$72.00/hr`/counts, create/edit
   defaults/custom, successful status and reload persistence, API failure
   alert retains state, mass assignment ticks/unticks/save/move between
   categories/reload + count refresh, delete dialog in-use count/replacement/
   leave-unassigned/disabled-until-choice/Cancel/Escape/backdrop no request,
   last-category error surfaced `role="alert"`, accessibility roles/focus/
   keyboard, no overflow.
3. Manager mobile 390px `/pay-categories`: drawer link/topbar title/back,
   list/rate formatting, create/edit/mass assign/save persistence, delete
   choice flow, API failure alert, >=40px touch targets, no horizontal
   overflow, keyboard/Escape.
4. Staff UI + Schedule/Payroll integration: assigned Staff category name +
   disabled/read-only derived rate with guidance and unrelated edit save vs
   uncategorized editable rate; Schedule week with category-assigned shifts on
   weekday/Sunday/PH shows `data-cents` and formatted daily/weekly costs
   (draft+published, open excluded, location filter scoped, search ignored);
   Payroll draft preview shows category day-rate amounts and updates after
   category edit; finalised snapshot immutable (existing `e2e/20`–`23`
   regression kept green); employee/unauthenticated `/pay-categories` RBAC
   page redirects; all created fixtures cleaned up restoring defaults/unassigned
   staff.

Superseded legacy assertions updated in this acceptance commit (without
weakening/skipping):
- `tests/acceptance/ac-36-remote-batch.test.mjs` — expected remote migration
  names include `008_phase14_pay_categories` and 8 migration batch requests
  (was 7).
- `tests/acceptance/ac-36-data-layer.test.mjs` — local migration checks
  include 007 and 008.
- `tests/acceptance/ac-38-bootstrap-health.test.mjs` — fresh bootstrap counts
  include `pay_categories: 3`.
- `e2e/05-design-shell.spec.ts` — manager desktop nav includes `Pay
  Categories` -> `/pay-categories`; employee nav has none.
- `e2e/06-mobile-shell.spec.ts` / `e2e/32-phase9-manager-mobile.spec.ts` —
  manager mobile drawer/options include `Pay Categories` -> `/pay-categories`
  (click-through loop includes it); employee drawer exclusions include
  `/pay-categories`.
- `e2e/01-seed-auth.spec.ts` — unauthenticated `/pay-categories` page redirect
  and `/api/pay-categories` 401 checks.

Manual validation (not automated): subjective visual review of desktop 1280px
and manager mobile 390px Pay Categories page/list/forms/checklist/delete
dialog styling; real handset/screen-reader walkthrough of announcements/
focus order; post-deploy live D1 read-only verification of three default
categories with exact rates and 24 existing staff unassigned with unchanged
hourly rates plus live create/edit/assign/delete/Schedule cost/Payroll preview
smoke and cleanup.

### Phase 14 — Manager-only Pay Categories page, default categories and mass employee assignment (VERIFIED PASS)

- **Verified commit:** `13fdbc19ce17a5795eb551a39c756067e34f5f9a` on
  `factory/phase-14-pay-categories` (base `main` `be1fc01`; planning commits
  `bd9e9b2`/`97da1c2`, acceptance contract + red tests `a58bd2f`,
  implementation `906d6ec`, Board-approved test-only fixture corrections
  `13fdbc1`).
- **Independent Verifier evidence:** `.pipeline/verify-13fdbc1.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material/open findings, 2
  non-blocking advisories A1–A2. Diff range `be1fc01..HEAD`: 42 files,
  +7057/-88 (production `src/` 20 files +1858/-45; `migrations/` 1 file +42;
  tests/E2E 13 files +3717/-7; docs/planning/root 8 files +1440/-36). Commands
  passed at exact HEAD: `git diff --check` (worktree and `be1fc01..HEAD`),
  `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`
  (123/123), `npm run build`, `npm run gate` (123/123), `npm run
  build:worker`, `npm run test:e2e` (177/177 Chromium incl. all 4
  `e2e/37-phase14-pay-categories.spec.ts` tests), targeted Phase 14 Node
  specs (20/20), hygiene scan, and independent seed/migration probes
  (`db.exec` vs split-statement D1 batch parity, fresh-empty zero rows,
  legacy preservation, duplicate safety).
- **ACs verified:** AC-59 pay category model (`pay_categories` with
  case-insensitive unique name, three non-negative integer AUD-cent rates,
  timestamps), nullable `employee_profiles.pay_category_id` FK + index,
  seed/bootstrap exact three defaults in order (`Casual` 3305/4600/7200,
  `Part-time(Employees)` 0/0/0, `Part-time(Managers)` 0/0/0) with all staff
  unassigned and rates unchanged, forward-only D1-compatible migration
  `008_phase14_pay_categories.sql` (baseline-guarded duplicate-safe inserts,
  zero rows on fresh empty schema, split-batch parity), `provision:staff`
  compatibility; AC-60 manager-only `/api/pay-categories` RBAC/CRUD/validation/
  exact-shape list/create/partial-update with atomic Normal-rate staff sync/
  exact-membership mass assignment (assign, move, unassign with last-synced
  rate retention, idempotence)/delete with replacement-or-unassign, last-
  category and in-use 409 guards, atomic zero-write failures, parameterised
  SQL; Staff API `payCategoryId`/`payCategoryName` + derived rate, conflicting
  PATCH rejection with no writes, `/api/profile` and employee responses omit
  category/rate/cost data; AC-61 standalone manager-only `/pay-categories`
  page with list/AUD rate formatting/counts/create/edit/delete confirmation
  dialog/mass-assignment checklist/`role="alert"`/`role="status"`, manager
  desktop nav + mobile drawer links, Staff category + read-only derived rate
  UI vs editable uncategorized rate, accessible labels/keyboard/focus/Escape,
  ≥40px touch targets and no overflow at 1280px/390px; AC-62 category day
  rates in Schedule cost (PH > Sunday > weekday/Saturday Normal, per-shift
  rounding, draft+published assigned, location scope, search ignored,
  uncategorized fallback, privacy) and Payroll (ordinary/overtime day-rate
  formulas, Casual goldens `$264.40`/`$368.00`/`$576.00`/`$264.40 + $49.58`,
  Saturday Normal, super/PAYG unchanged, draft recompute vs immutable
  finalised snapshot, uncategorized `$30/hr` goldens unchanged); AC-63 docs
  (`README.md`, `docs/CLOUDFLARE_DEPLOYMENT.md` migration 008/rollback/
  provisioning/live verification, `AGENTS.md` migration 008 note, planning
  docs), new Node/Playwright coverage and superseded-assertion updates without
  weakening, cumulative AC-1..AC-58 regression intact.
- **Test-fixture corrections (`13fdbc1`, Board-approved):** D1 seeded shifts
  count `=== 0`; D2 super `17674` = 12% of ordinary `147280`; D3 retained
  uncategorized rate `36.10` after unassignment; D4 cleanup PATCH uses only
  the four allow-listed fields. No weakening; verified by Independent
  Verifier.
- **Tasks complete:** P14-T1, P14-T2, P14-T3, P14-T4, and P14-T5 (verified
  through RYA-100 → RYA-101 → RYA-102 PASS and released 2026-12-30).
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** A1 — `MAP.md` Fog section
  stale phrasing "(Phase 14 plan awaiting Board approval)"; resolved by the
  docs PASS record commit. A2 — `finalisePayRun` in
  `src/lib/payroll-store.ts` recomputes `employeeCategoryRates` after
  `buildDraftPreview`, so under a theoretical concurrent category-rate
  edit/unassignment between the two DB reads frozen amounts and payslip line
  rate metadata could disagree; local single-manager usage unaffected and no
  spec/observed failure, optional hardening for a future fix round.
- **Release completed 2026-12-30:** Board approved release-gate interaction
  `c8599721-3272-441c-b993-9fd6cd67110e` (accepted 2026-12-30T08:54:14Z).
  Verified HEAD `13fdbc1` plus docs PASS record `ab24253` pushed to `main`
  (`be1fc01..ab24253`); GitHub Actions "Deploy digipark" run `52715989091`
  green (`gate` job 163149623891, `deploy` job 163150659202: remote D1
  migration `008_phase14_pay_categories` applied `2026-12-30T08:57:20.459Z`,
  Worker build/deploy `digipark`, `smoke:live`). Read-only D1 verification
  confirmed migrations 001–008, exactly the 3 default categories with exact
  rates, 24 profiles unassigned with 0 orphaned refs, and preserved
  pre-existing 4 staff `$33.05` rates, 3 pre-existing 2026-12-29 shifts, 0
  timesheets/pay runs/clock sessions and 2 pre-existing manager sessions
  (`33`, `71`); all smoke-created categories/shifts/timesheets/holidays/pay
  runs/sessions were cleaned up and baseline row counts restored. Live API
  smoke on `https://digipark.digipark.workers.dev` passed **23/23** checks;
  live desktop 1280×800 + manager mobile 390×844 UI smoke passed **13/13**
  checks (an initial smoke-script click raced React hydration and failed
  before any mutation; the script was hardened to wait for hydration and the
  full run passed with no app change or defect). Remaining human follow-up:
  subjective visual, keyboard and screen-reader review.

## RYA-104 schedule workflow decisions (Board request 2026-12-30; defaults approved at Zone 1 gate via interaction `813a28d6-417d-4dfb-ae69-7200c667296e`)

Board request RYA-104 specifies the desired Schedule workflow (persisted
manager-editable Default Week Template, explicit 1-click Load default shifts,
Copy previous week slots-only vs include assigned staff, one-click clone as
unassigned draft, empty-slot/draft quick delete/compact cards, publish-all
safeguard dialog/modes, manager-only RBAC, atomic SQL, D1 compatibility,
Node/Playwright coverage). Before writing docs the Factory Lead inspected the
current Schedule API/store/UI/dialogs, schema/migrations 001–008, seed/
bootstrap, service worker cache rules and existing schedule tests. The
following defaults are pinned in `ANSWERS.md` Q-018 and approved by the Board
at the Zone 1 gate (accepted 2026-12-30T10:46:34Z):

1. **Storage/API defaults:** `week_template_slots` per-area rows (multiple
   slots; `start_time`/`end_time`/`break_minutes`/canonical Mon–Sun
   `active_days`; no notes/location/status); manager-only `/api/week-template`
   GET/POST and `/{id}` PATCH/DELETE; `activeDays` returned as ordered weekday
   names; unknown keys/invalid values `400`, missing `404`, RBAC `401/403`.
2. **Seeded defaults:** six slots — Manager/Supervisor 09:00–17:00 break 30
   Mon–Fri; Retail, Reception and 7D Cinema, Guest Experience and 7D each
   09:00–17:00 break 30 Mon–Sun; Birthday Party 10:00–16:00 break 0 Fri–Sun.
   Migration 009 inserts them only on an existing baseline; seed/bootstrap
   create them on fresh baseline; fresh empty schema inserts zero rows; custom
   areas/data untouched; area delete removes the deleted area's slots atomically
   without changing usage-count shapes.
3. **Load defaults:** `POST /api/schedule/load-defaults` `{ weekStart,
   locationId }`, expands active template weekdays for viewed week/target
   location into unassigned `draft` shifts with `notes: ""`, skips exact
   existing slots (location/date/area/start/end/break), one atomic batch, 200
   `{ createdCount, skippedCount, shifts }`; never auto-creates on week
   navigation; UI uses active location or first/default location when All
   locations selected; empty-week banner + always-available toolbar button.
4. **Copy previous week:** `POST /api/schedule/copy-week` `{ weekStart,
   locationId, mode: "slots" | "assigned" }` copies previous week same
   location +7 days as drafts preserving area/location/time/break/notes,
   skips exact target slots, one atomic batch; `slots` default/recommended
   (all unassigned); `assigned` keeps employees only when active, not on
   approved leave at target date and free of hard overlaps with existing or
   same-request copies, otherwise unassigned with reason in response
   `unassigned`; confirmation dialog before write and result summary.
5. **Clone:** `POST /api/shifts/{id}/clone` exact body `{}`, manager-only,
   creates same-date/same-area/location/time/break/notes copy with
   `employeeId: null`, `status: "draft"`, no conflict validation/notification,
   returns 201 `{ shift, warnings: [] }`; every desktop/mobile shift card has
   1-click Copy; existing `/duplicate` unchanged; optional "Copy to other
   days…" picker deferred/out of scope.
6. **Draft cards/pruning:** unassigned drafts get lighter/dashed empty-slot
   style + `data-empty-slot="true"` + badge while preserving Open text/
   attributes; manager schedule records add `hasLinkedTimesheets`; draft cards
   without linked timesheets show 1-click Delete (`data-testid="delete-shift"`,
   accessible name Delete) calling existing DELETE; published cards keep
   Edit-dialog delete + linked-timesheet 409 guard; compact no-wrap desktop
   actions with tooltips/aria-labels and preserved Edit/Assign names; desktop
   card body/Edit opens Edit dialog; manager mobile >=40px targets and no
   horizontal overflow at 390px.
7. **Publish-all safeguard:** `POST /api/shifts/publish-all` gains optional
   `mode`: `assigned` (safe default when omitted), `assigned_and_delete_unassigned`,
   `all`; atomic all-or-nothing with counts response; UI publishes immediately
   only when no unassigned drafts exist, otherwise accessible dialog with
   counts and three radio options defaulting to Publish assigned shifts only,
   Cancel/Escape no-op; unassigned drafts become Open shifts only under
   explicit `all`.
8. **Verification/release:** new Node acceptance tests + `e2e/38-phase15-
   schedule-ux.spec.ts` at 1280px and 390px; docs README/Cloudflare/AGENTS/
   planning updated; full gate + worker build; Independent Verifier PASS and
   assessment-only PR-readiness PASS; release only after explicit Board release
   approval.

## Phase 15 tasks (verified PASS at b9a24bf — released 2026-12-30)

Phase 15 implements AC-64–AC-69 on branch `factory/phase-15-schedule-ux`
from `main` `387b2e3` + planning commit `d6a7c8e` + acceptance contract/red
tests `f26c337` + implementation `c161a33` + test-only fixture corrections
`b9a24bf`. Keep all AC-1–AC-63 behavior/tests green, updating superseded
assertions without weakening/skipping (no `.skip`/`.only`).

### P15-T1 Default Week Template data model, migration 009, seed/bootstrap and manager-only API (AC-64)

- Add D1-compatible forward-only
  `migrations/009_phase15_week_shift_templates.sql`: create
  `week_template_slots` (`id INTEGER PRIMARY KEY AUTOINCREMENT`, `area_id
  INTEGER NOT NULL REFERENCES areas(id)`, `start_time TEXT NOT NULL`,
  `end_time TEXT NOT NULL`, `break_minutes INTEGER NOT NULL DEFAULT 0 CHECK
  (break_minutes >= 0)`, `active_days TEXT NOT NULL`, `created_at TEXT NOT
  NULL`, `updated_at TEXT NOT NULL`) and `idx_week_template_slots_area`;
  insert the six defaults only when a baseline business row and matching
  baseline area name exist, duplicate-guarded by exact slot identity; fresh
  empty schema inserts zero rows; existing staff/areas/custom data/shifts/
  timesheets/pay categories untouched; no transaction control/PRAGMA/VACUUM/
  ATTACH/DETACH; works via `db.exec` and `splitSqlStatements` D1 batch.
- Update `src/lib/seed.ts` to insert the six default slots with deterministic
  ids 1–6 on fresh baseline (idempotent) and `src/lib/bootstrap.ts` to insert
  the same six on fresh bootstrap only; keep migration list/docs in sync.
- Add manager-only template store/router helpers using async SQL and
  parameterised statements (`src/lib/week-template-store.ts` or equivalent
  pinned by contract): GET `/api/week-template` ordered list with area name/
  colour and normalized Monday–Sunday `activeDays`; POST exact
  `{ areaId, startTime, endTime, breakMinutes?, activeDays }` returning 201
  `{ slot }`; PATCH `/api/week-template/{id}` partial merged validation
  returning 200 `{ slot }`; DELETE returning 200 `{ ok: true, deletedSlotId }`
  / 404. Validate area existence, HH:MM times, end != start, span <= 24h,
  break integer >= 0 and < span, non-empty unique weekday names; reject
  unknown keys `400`; manager-only 401/403 `{ error }`.
- Extend `deleteAreaRecord` in `src/lib/store.ts` to delete the deleted area's
  `week_template_slots` in the same atomic batch (replacement area slots
  unchanged; area referenced only by template slots deletable without
  replacement) without changing existing `/api/areas` response shapes.
- Focused checks: `npm run db:reset`, `npm run typecheck`, targeted Node
  migration/seed/bootstrap/template API tests.

### P15-T2 Load default shifts and Copy previous week manager APIs (AC-65)

- Add pure/template expansion helpers (e.g. `src/lib/schedule-template.ts`)
  for active-day expansion, exact-slot matching and copy-week conflict
  decisions, unit-testable without DB.
- Extend `src/lib/schedule-store.ts` (or dedicated module) + add
  `src/app/api/schedule/load-defaults/route.ts` and
  `src/app/api/schedule/copy-week/route.ts`:
  - load-defaults: exact `{ weekStart, locationId }` validation (Monday,
    existing location), expand template slots across week active days into
    unassigned `draft` shifts with notes `""`, skip exact existing slot
    matches (location/date/area/start/end/break), insert remaining in one
    `db.batch()` no notifications; return 200 `{ createdCount, skippedCount,
    shifts }`; empty template returns zero.
  - copy-week: exact `{ weekStart, locationId, mode }` mode `slots`/`assigned`;
    read previous week source shifts at location; skip exact target slots;
    create drafts preserving area/location/start/end/break/notes in one
    atomic batch no notifications; slots mode employee null; assigned mode
    keeps employee only if exists+active, no approved leave on target date,
    no hard overlap with any existing shift (any status/location) or earlier
    same-request assigned copy; otherwise unassigned + `unassigned` entry
    `{ sourceShiftId, date, employeeId, employeeName, reason }` reason
    `inactive`/`leave`/`conflict`; return 200 `{ mode, createdCount,
    skippedExistingCount, created, unassigned }`.
  - Both manager-only 401/403, parameterised SQL, unknown keys/invalid input
    400 `{ error }`, atomic failure leaves zero partial writes.
- Focused checks: `npm run typecheck`, `npm run lint`, targeted Node API/
  helper tests.

### P15-T3 Schedule Week template, Load default shifts, empty-week banner and Copy previous week UI (AC-65)

- Add manager-only Week template dialog (new component or in
  `ScheduleClient.tsx` using `Modal`) reachable from toolbar button
  `data-testid="week-template-button"` (accessible name Week template) and
  from Manage shift areas panel (`src/components/ScheduleClient.tsx` /
  `AreaManagement.tsx` as needed): list slots with area/start–end/break/
  active days; add/edit/delete slot controls with area select (live areas
  incl. custom), start/end time, break minutes, Mon–Sun checkboxes at least
  one day; calls `/api/week-template` CRUD; `role="alert"` errors,
  `role="status"` success, persistence across reload, Cancel/Escape/backdrop
  no writes, focus restore, >=40px mobile touch targets, no overflow
  1280px/390px. Employees never see control/dialog.
- Toolbar always-visible manager controls `load-default-shifts-button`
  (Load default shifts) and `copy-previous-week-button` (Copy previous week),
  plus empty-week banner `data-testid="empty-week-banner"` when viewed week
  has zero shifts in current location scope (all locations when All selected)
  containing both actions. When All locations selected, target first/default
  location and show it; never create for all locations.
- Load default shifts click -> immediate POST `/api/schedule/load-defaults`
  for viewed week/target location, reload schedule, `role="status"` summary
  created/skipped, `role="alert"` errors/offline no replay.
- Copy previous week click -> accessible `data-testid="copy-week-dialog"`
  with radios Slots only (Recommended, default) and Include assigned staff,
  target week/location summary, Confirm/Cancel; no request until confirm,
  Cancel/Escape/backdrop no-op; POST `/api/schedule/copy-week`; errors alert;
  success reloads and shows `role="status"` summary with created/skipped and
  assigned-mode unassigned conflicts/reasons.
- Focused checks: `npm run lint`, `npm run typecheck`, targeted Playwright
  coverage and existing schedule E2E regression.

### P15-T4 One-click clone API/card actions, empty-slot draft styling, quick delete and compact cards (AC-66, AC-67)

- Add manager-only `src/app/api/shifts/[id]/clone/route.ts` + store function:
  exact `{}` body validation, source 404/invalid id 400, create clone with
  same date/area/location/start/end/break/notes and explicit employeeId null/
  status draft (no conflict/notification/linked-timesheet block), return 201
  `{ shift, warnings: [] }`; keep `/api/shifts/[id]/duplicate` behavior
  unchanged. Extend manager `GET /api/schedule` records with
  `hasLinkedTimesheets` boolean via timesheet_entries count (employee
  responses omit/remain unchanged).
- ScheduleClient desktop `renderShiftBlock`: direct Copy button
  `data-testid="copy-shift"` aria-label/title Copy calling clone immediately;
  direct Delete button `data-testid="delete-shift"` aria-label/title Delete
  only on drafts with `hasLinkedTimesheets === false` calling existing DELETE
  immediately (no confirmation; error alert, no removal on failure); preserve
  Edit and Assign accessible names/testid and Edit dialog; compact no-wrap
  action row with tooltips/aria-labels; clicking non-action card body or Edit
  opens Edit dialog (action buttons stop propagation; drag/drop preserved);
  unassigned drafts get lighter/dashed empty-slot CSS class,
  `data-empty-slot="true"` + visible empty-slot badge while keeping existing
  Open text/data attributes; published open/assigned draft visuals distinct;
  all action buttons focus-visible/keyboard accessible.
- Manager mobile day rows (`mobile-shift`) and week blocks
  (`deputy-week-block`): add Copy (`copy-shift`, aria-label Copy) and eligible
  draft Delete (`delete-shift`, aria-label Delete) actions alongside existing
  Assign; >=40px touch targets, wrap vertically inside week blocks as needed,
  zero horizontal overflow at 390px; empty-slot styling/`data-empty-slot`
  applied; preserve row link/detail behavior and Assign chooser; no quick
  Delete on published or linked drafts.
- CSS in `src/app/globals.css` for empty-slot dashed/lighter styles, compact
  desktop action row/no-wrap, mobile touch targets/overflow. Update overlays
  as needed without regressing existing appearance/selectors.
- Focused checks: `npm run lint`, `npm run typecheck`, targeted Node/Playwright
  clone/draft action tests, existing drag/drop/Assign/cost/hours E2E.

### P15-T5 Publish-all safeguard modes API and confirmation dialog (AC-68)

- Extend `POST /api/shifts/publish-all` + `publishAllDrafts` store:
  accept optional `mode` `assigned` (default when omitted) /
  `assigned_and_delete_unassigned` / `all`, reject unknown fields/invalid
  values 400, validate manager RBAC/location; select drafts in week/location
  scope; validate assigned drafts pairwise/timing/active/conflicts as today;
  reject 409 if deleting unassigned draft with linked timesheet; execute
  updates/deletes/notifications in one atomic batch; return 200 `{ mode,
  published, shifts, warnings, assignedPublished, openPublished,
  unassignedDeleted, unassignedRemaining }`; ensure validation failures leave
  all drafts/statuses/notifications unchanged. Keep assigned-only legacy
  results.
- ScheduleClient publish-all flow: compute assigned/unassigned draft counts
  in viewed week/location scope (unfiltered by search); if no unassigned
  drafts call API immediately `mode: "assigned"` as before; else open
  accessible `data-testid="publish-all-dialog"` showing exact counts text
  and three radio options with labels Publish assigned shifts only (default/
  recommended), Publish assigned shifts & delete unassigned drafts, Publish
  all (including unassigned as Open shifts); Confirm sends selected mode;
  Cancel/Escape/backdrop no request/no changes; errors `role="alert"`; success
  closes/reloads/`role="status"`; focus/keyboard/≥40px mobile targets.
- Focused checks: `npm run lint`, `npm run typecheck`, targeted Node
  publish-all tests, existing publish-all E2E (assigned-only) regression.

### P15-T6 Tests, docs, full gate, independent verification and release gate (AC-69)

- New Node acceptance tests:
  migration 009 on legacy 001–008 DB with cited/custom data (defaults only
  for baseline areas, custom preserved, fresh empty zero, split-statement D1
  parity, duplicate safe, schema/index exact, forward-only); seed/bootstrap
  exact six defaults/idempotency; template CRUD validation/RBAC/ordering/
  area-delete cleanup; load-defaults active days/location/dedupe/atomic/RBAC;
  copy-week slots/assigned/modes/conflict/inactive/leave/skip/atomic/RBAC;
  clone-as-unassigned-draft with linked timesheet/source statuses/RBAC/404/
  existing duplicate unchanged; publish-all modes/counts/failure atomicity/
  omitted safe default/RBAC; manager hasLinkedTimesheets/employee privacy;
  service-worker unchanged non-cache of new mutations.
- New Playwright spec `e2e/38-phase15-schedule-ux.spec.ts` for desktop
  1280px + manager mobile 390px covering AC-64–AC-68 flows, empty-week banner,
  no auto-populate on week nav, template dialog CRUD/custom area, copy dialog
  cancel/Escape/conflicts, clone on all card types, draft quick delete/
  published/linked guard, empty-slot attributes/styles, compact no-wrap/no
  overflow/touch targets, card body edit, drag/drop+Assign regression,
  publish-all assigned-only vs mixed dialog three modes, RBAC employee/unauth,
  cost/hours unchanged. Update superseded assertions/fixtures without
  weakening/skipping; no `.skip`/`.only`.
- Update `README.md` (template defaults/editing, load/copy semantics/dedupe/
  no auto-create, clone, empty-slot/draft delete/publish modes, APIs/RBAC,
  migration 009), `docs/CLOUDFLARE_DEPLOYMENT.md` (migration 009 behavior/
  fresh-empty/baseline defaults/custom areas/forward-only rollback/live
  verification/live smoke), `AGENTS.md` layout/migrations notes (`001`–`009`
  and new routes), planning docs status only after Independent Verifier PASS;
  no secrets/credentials/generated DB files.
- Full local validation at exact Phase 15 HEAD: `npm run db:reset`,
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
  `git diff --check`, `git status --short`.
- Zone 2 chain: Acceptance (red tests) → Implementer (green, local commit) →
  Independent Verifier read-only grading exact HEAD writing
  `.pipeline/verify-<short-sha>.md`; max 3 verify ⇄ fix rounds; assessment-
  only PR-readiness PASS. Release only after explicit Board release approval:
  merge/push verified HEAD to `main`; approved GitHub Actions pipeline gate +
  remote D1 migration 009 + Worker build/deploy `digipark` + smoke green;
  read-only D1 verification confirms migration 009 and six default template
  slots with existing data/custom areas/24 profiles preserved; live desktop
  and manager mobile template/load/copy/clone/draft delete/publish modes + RBAC
  smoke pass and clean up.

## Phase 15 acceptance contract (adopted at /acceptance, 2026-12-30)

Phase 15 (RYA-104 -> Implementer -> Independent Verifier; parent RYA-104)
encodes AC-64, AC-65, AC-66, AC-67, AC-68 and AC-69 on phase branch
`factory/phase-15-schedule-ux` from planning commit `d6a7c8e` (`main`
`387b2e3`). `src/**` and `migrations/**` remain at `d6a7c8e` in the acceptance
commit; only red tests, this contract and superseded legacy assertions are
committed. No production feature code is implemented by acceptance.
`migrations/009_phase15_week_shift_templates.sql` is asserted missing-red and
left for the Implementer. All AC-1..AC-63 behavior/tests remain green unless
explicitly superseded below.

### Pinned files and exports

- Migration: `migrations/009_phase15_week_shift_templates.sql`.
- Seed/bootstrap: `src/lib/seed.ts` and `src/lib/bootstrap.ts` (fresh
  baseline/bootstrap only; deterministic slot ids 1-6).
- Template store: `src/lib/week-template-store.ts` exporting
  `listWeekTemplateSlots`, `createWeekTemplateSlot`, `updateWeekTemplateSlot`,
  `deleteWeekTemplateSlot`; portable async SQL via `./db` (no
  `node:sqlite`/`node:fs`), parameterised statements with `?`/`.bind(...)`,
  no SQL string interpolation of request values, `ApiError` with numeric
  `status`, no `console.*`. Store functions validate the same rules as the
  routes (including rejecting unknown keys with `400`) so direct store use
  cannot bypass them.
- Pure helpers: `src/lib/schedule-template.ts` exporting
  `WEEKDAY_ORDER`, `normalizeActiveDays`, `serializeActiveDays`,
  `parseActiveDays`, `expandTemplateSlotsForWeek`, `templateSlotIdentity`,
  `dedupeTemplateCandidates`, `resolveCopyWeekAssignee` (exact semantics
  below).
- Schedule store: `src/lib/schedule-store.ts` keeps existing exports and adds
  `loadDefaultShifts`, `copyPreviousWeek`, `cloneShift`; extends
  `publishAllDrafts` with `mode` and count fields; manager `listSchedule`
  shifts gain `hasLinkedTimesheets: boolean`.
- API routes: `src/app/api/week-template/route.ts` (GET/POST),
  `src/app/api/week-template/[id]/route.ts` (PATCH/DELETE),
  `src/app/api/schedule/load-defaults/route.ts` (POST),
  `src/app/api/schedule/copy-week/route.ts` (POST),
  `src/app/api/shifts/[id]/clone/route.ts` (POST), extended
  `src/app/api/shifts/publish-all/route.ts` (POST) and unchanged
  `src/app/api/shifts/[id]/duplicate/route.ts`. All new routes are
  manager-only server-side (`requireApiManager`), use `parseJsonBody` /
  `rejectUnknownKeys` exact allow-lists / `parseIdParam` where applicable,
  never execute raw SQL and return consistent `{ error }` JSON (401
  unauthenticated, 403 employee, 400 validation, 404 missing, 409 conflict).
- UI: `src/components/ScheduleClient.tsx` (plus optional helper components
  under `src/components/` e.g. `WeekTemplateDialog.tsx`) and
  `src/app/globals.css`; `src/app/(app)/schedule/page.tsx` remains protected
  by `requirePageUser` and passes `role`.
- Seed/bootstrap: fresh local seed and fresh production bootstrap create
  exactly six slots with ids 1-6; existing baseline bootstrap (no manager)
  does not seed template slots; repeated runs are deterministic/idempotent.

### AC-64 data model, migration 009, seed/bootstrap and template API

**`week_template_slots` schema (exact):**
```sql
CREATE TABLE IF NOT EXISTS week_template_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area_id INTEGER NOT NULL REFERENCES areas(id),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
  active_days TEXT NOT NULL CHECK (
    length(active_days) = 7
    AND active_days NOT GLOB '*[^01]*'
    AND instr(active_days, '1') > 0
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_week_template_slots_area
  ON week_template_slots(area_id);
```
`active_days` is the canonical seven-character Monday-Sunday `'1'`/`'0'`
string. The table carries no location, employee, notes or status columns.

**Six default slots (exact values/order; seed/bootstrap ids 1-6):**
1. `Manager/Supervisor` — `09:00`–`17:00`, break `30`, `1111100` (Mon-Fri).
2. `Retail` — `09:00`–`17:00`, break `30`, `1111111` (Mon-Sun).
3. `Birthday Party` — `10:00`–`16:00`, break `0`, `0000111` (Fri-Sun).
4. `Reception and 7D Cinema` — `09:00`–`17:00`, break `30`, `1111111`.
5. `Guest Experience` — `09:00`–`17:00`, break `30`, `1111111`.
6. `7D` — `09:00`–`17:00`, break `30`, `1111111`.

**Migration 009 fixture matrix (pinned by
`tests/acceptance/ac-64-migration-009.test.mjs`):**
- D1-compatible forward-only SQL; no `BEGIN`/`COMMIT`/`ROLLBACK`/`VACUUM`/
  `ATTACH`/`DETACH`/`PRAGMA`; creates table + named index.
- Legacy 001-008 database with business, locations, baseline and custom
  areas, users/profiles with rates/roles/leave/pay category, shifts, clock
  sessions, timesheets, pay categories: applying 009 inserts exactly the six
  defaults (ids 1-6 in the table, joined to the matching baseline area names;
  `active_days` canonical bits) only for matching baseline areas, inserts
  none for custom areas, preserves every pre-existing row/field untouched and
  leaves `PRAGMA foreign_key_check` empty. Constraint checks reject negative
  break, invalid/all-zero `active_days`, and unknown `area_id` foreign keys.
- Each default is a guarded `INSERT ... SELECT` requiring a baseline
  `business` row, the matching baseline area row by name, and `NOT EXISTS`
  an identical slot (same area_id, start_time, end_time, break_minutes and
  active_days). Exactly six default INSERT statements.
- Fresh empty schema through 008: 009 creates schema/index and inserts zero
  rows; fresh all-migrations DB records `009_phase15_week_shift_templates`
  with zero slots before seed/bootstrap. Baseline areas without a business
  row insert zero. Partial baseline area sets insert only matching defaults.
- Pre-existing identical slot is preserved (not duplicated); a pre-existing
  slot with a different identity (e.g. different break) does not suppress the
  default; re-running the migration or guarded INSERT statements is
  duplicate-safe.
- Identical schema/data via `db.exec` and via `splitSqlStatements` + async
  `db.batch` (>=8 split statements: table + index + six guarded inserts).

**Seed/bootstrap (pinned by `tests/acceptance/ac-64-week-template-data.test.mjs`):**
- Isolated `npm run db:reset` produces exactly the six defaults with ids 1-6,
  exact area/start/end/break/active_days and non-empty timestamps; repeated
  reset and direct `seedDatabaseIfEmpty` are deterministic/idempotent.
- Fresh migrated DB + `bootstrapProductionManager`: business/location/six
  areas/manager profile + six template slots ids 1-6 in the same atomic
  batch; second run refuses with zero changes; simulated mid-batch failure
  rolls back business/locations/areas/users/profiles/pay categories and
  template slots. Existing baseline (business/areas present, no manager)
  bootstraps the manager without seeding template slots.

**Template JSON object (exact keys):** `{ id, areaId, areaName, areaColour,
startTime, endTime, breakMinutes, activeDays }` where `activeDays` is an
ordered Monday-Sunday array of lowercase weekday names (`"monday"`...).
`GET /api/week-template` returns `200 { "slots": [...] }` ordered by
`areaId`, `startTime`, `endTime`, `id`.
- `POST /api/week-template` accepts exactly `{ areaId, startTime, endTime,
  breakMinutes?, activeDays }` (unknown key `400`; non-object/invalid JSON
  `400`). `areaId` safe integer >0 naming an existing area (`400` otherwise);
  `startTime`/`endTime` valid `HH:MM`, different, span <=24h; `breakMinutes`
  defaults to `0`, must be a JSON integer >=0 and < span; `activeDays`
  non-empty array of unique valid lowercase weekday names (order arbitrary,
  normalized Monday-Sunday on storage/response; uppercase/duplicates/empty/
  invalid/non-array `400`). Returns `201 { "slot": {...} }`.
- `PATCH /api/week-template/{id}`: invalid id `400`, missing slot `404`,
  accepts any subset of the same fields plus `{}` (unknown keys `400`),
  merges with existing values for validation, updates `updated_at`, returns
  `200 { "slot": {...} }`. Any invalid merged value `400` with zero writes.
- `DELETE /api/week-template/{id}`: invalid id `400`, missing `404`, success
  `200 { "ok": true, "deletedSlotId": id }`.
- All routes manager-only (`401`/`403 { error }`). Store validation/statuses
  match.

**Area deletion (AC-52 preserved):** `deleteAreaRecord` removes the deleted
area's `week_template_slots` in the same atomic `db.batch()`; template slots
are not moved to a replacement area and the replacement area's slots remain
unchanged. Deleting an area referenced only by template slots succeeds
without a replacement (existing four usage-count fields remain `staffCount`,
`shiftCount`, `clockSessionCount`, `timesheetEntryCount` and are unchanged;
response shape unchanged). A failing batch rolls back slot deletion and area
deletion. `listAreasWithUsage` adds no fifth count field.

### AC-65 helpers, Load default shifts, Copy previous week and template UI

**Pure helper semantics (`src/lib/schedule-template.ts`, pinned by
`tests/acceptance/ac-65-schedule-templates.test.mjs`):**
- `WEEKDAY_ORDER = ["monday","tuesday","wednesday","thursday","friday",
  "saturday","sunday"]`.
- `normalizeActiveDays(input: unknown)` accepts a non-empty array of unique
  exact lowercase weekday names in any order and returns them ordered
  Monday-Sunday; rejects anything else (empty/non-array/uppercase/duplicates/
  unknown) with `ApiError(400)`.
- `serializeActiveDays` returns the seven-character `'1'`/`'0'` bit string
  for valid days; `parseActiveDays(bits)` returns the ordered weekday names
  array and rejects invalid length/characters/all-zero with `ApiError(400)`.
- `expandTemplateSlotsForWeek(weekStart, slots)` requires a valid Monday
  weekStart (`ApiError(400)` otherwise); for each slot in input order and
  each Monday-Sunday date whose weekday is active, returns
  `{ date, areaId, startTime, endTime, breakMinutes }` in slot order then
  date order (activeDays accepted as array or canonical bit string).
- `templateSlotIdentity({ locationId, date, areaId, startTime, endTime,
  breakMinutes })` returns the exact deterministic string
  `${locationId}|${date}|${areaId}|${startTime}|${endTime}|${breakMinutes}`.
- `dedupeTemplateCandidates(candidates, existing)` filters candidates whose
  identity matches any existing shift identity (only the six identity fields
  matter; employee/status/notes irrelevant), preserves candidate order and
  returns `{ toCreate, skippedCount }` where `skippedCount` is the number
  filtered out.
- `resolveCopyWeekAssignee({ sourceEmployeeId, employee, hasApprovedLeaveOnTargetDate,
  targetDate, startTime, endTime, existingShifts, earlierAssignedCopies,
  timezone? })` returns `{ employeeId, reason }`. Unassigned source
  (`sourceEmployeeId === null`) returns `{ employeeId: null, reason: null }`.
  Precedence: missing/inactive employee (`employee === null || !employee.active`)
  -> `{ employeeId: null, reason: "inactive" }`; approved leave -> `"leave"`;
  hard interval overlap (existing shifts for that employee on any status/
  location, or earlier assigned copies in the same request; default
  Australia/Sydney timing, cross-midnight aware) -> `"conflict"`; otherwise
  `{ employeeId: sourceEmployeeId, reason: null }`. Non-overlapping/adjacent
  or other-employee shifts and unassigned earlier copies do not conflict.

**`POST /api/schedule/load-defaults` (pinned by
`tests/acceptance/ac-65-schedule-templates.test.mjs` + `e2e/38`):**
- Manager-only `401`/`403 { error }`; exact body `{ weekStart, locationId }`
  (unknown keys `400`, non-object/invalid JSON `400`). `weekStart` must be a
  provided string valid date and Monday (`400` otherwise, no current-week
  default); `locationId` required safe integer >0 naming an existing
  location (`400` otherwise).
- Atomically creates unassigned `draft` shifts (`employeeId: null`, `status:
  "draft"`, `notes: ""`, requested `locationId`, slot `areaId`, date,
  start/end/break) for each active weekday of each persisted template slot
  across the viewed Monday-Sunday week. Exact-slot dedupe uses
  `templateSlotIdentity` (same locationId/date/areaId/startTime/endTime/
  breakMinutes) against existing shifts regardless of employee/status/notes.
  All inserts in one `db.batch()`, no notifications, existing shifts never
  modified, empty template creates zero, repeated calls create zero new
  shifts (all candidates skipped), and validation/failure rolls back all
  inserts. Store `loadDefaultShifts` validates the same input and throws
  `ApiError(400)`.
- Returns `200 { "createdCount", "skippedCount", "shifts": [ShiftRecord...] }`
  where `shifts` are the newly created records. Browsing/navigating weeks
  never auto-creates shifts. Newly created unassigned drafts keep
  `computeScheduleCosts` at `$0.00` (excluded from cost) and
  `computeAssignedPaidMinutes` totals unchanged (`0.00 hrs`).

**`POST /api/schedule/copy-week` (pinned by the same test + `e2e/38`):**
- Manager-only `401`/`403 { error }`; exact body `{ weekStart, locationId,
  mode }` (unknown keys `400`, invalid JSON `400`); `weekStart` provided
  valid Monday; `locationId` required existing; `mode` required enum
  `"slots" | "assigned"` (`400` otherwise).
- Reads the previous Monday-Sunday week (`weekStart - 7` through `weekStart -
  1`) at that location for all shifts (draft and published, assigned,
  unassigned/open). For each source shift creates a `draft` at `date + 7`
  preserving `areaId`, `locationId`, `startTime`, `endTime`, `breakMinutes`
  and `notes`; existing target shifts are never modified. A source shift is
  skipped (`skippedExistingCount`) when a target shift already exists before
  the request with the same target date/area/start/end/break (location
  implicit; any employee/status/notes). All inserts in one atomic
  `db.batch()`, no notifications, empty previous week returns zero
  counts/arrays.
- `mode: "slots"`: every created shift has `employeeId: null`;
  `unassigned: []`.
- `mode: "assigned"`: unassigned source shifts stay unassigned drafts and are
  not reported in `unassigned`. For assigned source shifts the source
  `employeeId` is kept only when the employee exists and is active, has no
  approved leave covering the target date, and has no hard interval overlap
  with any existing shift for that employee (any status/location) or any
  earlier assigned copy in the same request (earlier unassigned copies do not
  conflict); otherwise the created copy is unassigned and appended to
  `unassigned` with exact keys `{ sourceShiftId, date, employeeId,
  employeeName, reason }` (`date` is the target date, `employeeId` the source
  employee id, `employeeName` the source shift employee name/fallback,
  `reason` `"inactive" | "leave" | "conflict"` with precedence inactive >
  leave > conflict).
- Returns `200 { "mode", "createdCount", "skippedExistingCount", "created":
  [ShiftRecord...], "unassigned": [...] }`. Store `copyPreviousWeek` validates
  the same input and throws `ApiError(400)`.

**Template/Load/Copy UI (pinned by `e2e/38-phase15-schedule-ux.spec.ts`):**
- Manager toolbar button `data-testid="week-template-button"` accessible
  name **Week template**; the Manage shift areas panel has a second entry
  `data-testid="manage-week-template-button"` accessible name **Week
  template**. Both open `data-testid="week-template-dialog"` (role dialog,
  accessible name **Week template**) containing `data-testid=
  "week-template-slot-list"` and rows `data-testid="week-template-slot"`
  (`data-slot-id`, `data-area-id`) with `data-testid="week-template-slot-
  area"` exact area name, `data-testid="week-template-slot-time"` exact
  `HH:MM–HH:MM`, `data-testid="week-template-slot-break"` exact `<n> min
  break`, `data-testid="week-template-slot-days"` short day names joined by
  `, ` (`Mon`, `Tue`, ...), and buttons accessible names **Edit slot** and
  **Delete slot** (row-scoped). Trigger `data-testid="add-template-slot"`
  accessible name **Add slot** opens `data-testid="week-template-form"` with
  labelled `Area` select (all live areas including custom areas), `Start
  time`, `End time`, `Unpaid break (minutes)`, Monday..Sunday checkboxes
  whose accessible names are `Monday`..`Sunday` under `Active days`, buttons
  **Save slot** and **Cancel**; form title/heading **Add template slot** /
  **Edit template slot**. Dialog footer button `data-testid=
  "week-template-close"` accessible name **Close**. Validation errors render
  in `role="alert"` inside the dialog, success in `role="status"` matching
  `/saved|added|updated|deleted/i`. Add/edit/delete persist via `/api/week-
  template*` and survive reload; Delete slot calls DELETE immediately and
  surfaces failures in `role="alert"` keeping the row. Cancel form, Close,
  Escape and clicking `.hl-overlay` backdrop close with zero write requests;
  focus returns to the trigger; all controls keyboard accessible; mobile
  targets >=40px; zero horizontal overflow at 1280px/390px. The list updates
  after area create/delete (custom areas selectable).
- Manager toolbar always exposes `data-testid="load-default-shifts-button"`
  accessible name **Load default shifts** and `data-testid=
  "copy-previous-week-button"` accessible name **Copy previous week**. When
  the viewed week has zero shifts in the current location scope, a prominent
  `data-testid="empty-week-banner"` shows with both actions
  (`data-testid="empty-week-load-defaults-button"` / `data-testid="empty-
  week-copy-previous-week-button"`, same accessible names), text matching
  `/no shifts/i`, and `data-testid="empty-week-target-location"` naming the
  target location. With `All locations` selected, both actions target the
  first/default location, display that target location, and never create for
  all locations; with a specific location selected, use that location.
- Load default shifts click immediately POSTs `/api/schedule/load-defaults`
  with `{ weekStart, locationId: <number> }` (no confirmation), reloads the
  schedule, and shows `data-testid="schedule-action-status"` (`role=
  "status"`) text matching `/created \d+/i` and `/skipped \d+/i`. Errors
  including offline failures show `data-testid="schedule-action-alert"`
  (`role="alert"`) and are not queued/replayed. New unassigned drafts keep
  weekly/day cost `$0.00` and employee hours `0.00 hrs`.
- Copy previous week click opens `data-testid="copy-week-dialog"` (role
  dialog, accessible name **Copy previous week**) with radios **Slots only
  (Recommended)** (value `slots`, default checked) and **Include assigned
  staff** (value `assigned`), target summary `data-testid="copy-week-target-
  summary"` containing the target location name and ISO `weekStart` +
  `weekStart+6` dates, buttons **Confirm copy** (`data-testid="confirm-copy-
  week"`) and **Cancel**. No request until Confirm; Cancel/Escape/backdrop
  close with zero requests. Success reloads and shows `role="status"`
  summary with `/created \d+/i`, `/skipped \d+/i`, and in assigned mode any
  unassigned conflicts with `/unassigned/i`, employee names and reason tokens
  `inactive`/`leave`/`conflict`; errors `role="alert"`; dialog
  focus-managed, keyboard accessible, >=40px mobile targets.

### AC-66 One-click clone

**`POST /api/shifts/{id}/clone` (pinned by
`tests/acceptance/ac-66-clone.test.mjs` + `e2e/38`):**
- Manager-only `401`/`403 { error }`; invalid id `400`; malformed body/non-
  object or any key other than none (`{}` required) `400`; missing source
  `404`.
- Atomically creates a new shift with the same `date`, `areaId`,
  `locationId`, `startTime`, `endTime`, `breakMinutes` and `notes` as the
  source, explicitly `employeeId: null` and `status: "draft"`, regardless of
  source assigned/unassigned, draft/published or linked timesheet entries.
  No timing/employee conflict validation, no dedupe, no notifications, no
  modification of source. Returns `201 { "shift": ShiftRecord, "warnings":
  [] }`. Store `cloneShift(sourceId)` throws `ApiError(404)` when missing and
  returns the same `{ shift, warnings: [] }`.
- Existing `POST /api/shifts/{id}/duplicate` and `duplicateShift` behavior
  remain unchanged (assigned duplicate keeps employee, override support,
  conflict/active validation, messages/shape).
- Manager `GET /api/schedule` shift records include `hasLinkedTimesheets:
  boolean` (true iff any `timesheet_entries.shift_id` references the shift),
  including drafts/published/open. Employee schedule responses omit
  `hasLinkedTimesheets`, costs, rates and draft/template data. Existing
  `DELETE /api/shifts/{id}` keeps manager RBAC and linked-timesheet `409`
  guard server-side.

**Card Copy UI (pinned in `ScheduleClient.tsx` + `e2e/38`):** every manager
shift card — desktop `shift-block`, manager mobile day row `mobile-shift`,
manager mobile week block `deputy-week-block` — exposes a direct button
`data-testid="copy-shift"` with accessible name **Copy** (`aria-label=
"Copy"`) and `title="Copy"` for assigned/unassigned and draft/published
shifts. One click immediately POSTs `/api/shifts/{id}/clone` with `{}` (no
confirmation), does not open the Edit dialog, reloads the schedule, and
renders the clone in the same date/cell as an unassigned draft empty-slot card
while the source stays untouched; cost/hours exclude the clone. Errors show
`role="alert"` without partial UI changes; offline shows alert with no
replay. Employees never see Copy or manager actions.

### AC-67 Empty slots, draft quick delete and compact cards

**Pinned markup/CSS (verified by `tests/acceptance/ac-67-draft-cards.test.mjs`
+ `e2e/38`):**
- Unassigned `draft` shifts (`employeeId === null && status === "draft"`)
  expose `data-empty-slot="true"` on `shift-block`, manager `mobile-shift`
  and manager `deputy-week-block`; other shifts omit it (or `"false"`).
  Existing `data-status`, `data-open`, `data-shift-id`, `data-date`,
  `data-employee-id` (when assigned) and existing `Open` / `Open Shift` /
  `OPEN` text remain. Each empty-slot card has class
  `hl-sched-block-empty` / `hl-mobile-shift-empty` /
  `hl-week-block-empty` respectively and a visible
  `data-testid="empty-slot-badge"` with text **Empty slot** while retaining
  the existing Open label. Published open shifts keep their existing open
  styling and legend keys/counts (`empty`, `published`, `draft`, `open`,
  `warning`, `leave`, `unavailable`) unchanged.
- CSS in `src/app/globals.css`: `.hl-sched-block-empty`,
  `.hl-mobile-shift-empty`, `.hl-week-block-empty` use dashed border and a
  lighter/distinct background from assigned draft (`#f3f2fb`), published
  assigned (`#d2f8d9`) and published open (`#f9eef5`); `.hl-sched-block-
  actions` uses `flex-wrap: nowrap` so desktop actions stay on one compact
  row; new action buttons carry class `hl-shift-action`, are compact on
  desktop (no wrapping/overflow inside the seven-column grid) and within
  `@media (max-width: 767px)` have `min-width: 40px; min-height: 40px`.
- Draft quick Delete: `data-testid="delete-shift"` with accessible name
  **Delete** (`aria-label="Delete"`) and `title="Delete"` renders on desktop
  and mobile day/week cards only when `shift.status === "draft"` and
  `shift.hasLinkedTimesheets === false`. One click immediately calls `DELETE
  /api/shifts/{id}` (no confirmation), reloads removing the card on success,
  and surfaces 409/API/network errors in `role="alert"` while keeping the
  card. Published cards and drafts with `hasLinkedTimesheets === true` never
  render quick Delete and retain the Edit-dialog Delete flow/409 guard.
- Desktop compact actions: Copy, Delete (eligible drafts), Edit and Assign
  (`data-testid="assign-shift"`, accessible name **Assign**) have
  `aria-label`/`title` tooltips and visible focus/keyboard activation;
  action row does not wrap/overflow at 1280px and cards stay compact (no
  vertical bloat). Existing **Edit** accessible name preserved. Clicking a
  card's non-action body or Edit opens `Edit shift` dialog; action button
  clicks stop propagation and do not open it; existing drag-and-drop and
  Assign chooser remain intact; cost/hours behavior unchanged.
- Manager mobile day/week cards keep Copy/Assign/Delete(draft) at >=40px
  touch targets, wrap/stack actions within the card as needed, preserve row/
  block link navigation and Assign chooser, and have zero horizontal overflow
  at 390px.

### AC-68 Publish-all safeguard

**`POST /api/shifts/publish-all` + `publishAllDrafts` (pinned by
`tests/acceptance/ac-68-publish-all.test.mjs` + `e2e/38`):**
- Manager-only `401`/`403 { error }`; accepts `{ weekStart, locationId?,
  mode? }` (unknown keys `400`, invalid JSON `400`); `weekStart` provided
  valid Monday (`400` otherwise); `locationId` optional safe integer >0
  existing (`null`/absent = all locations; invalid/unknown `400`); `mode`
  optional enum `"assigned" | "assigned_and_delete_unassigned" | "all"`,
  omitted defaults safely to `"assigned"`, any other value (including null)
  `400`. Store validates weekStart/location/mode similarly.
- Scopes draft shifts to the Monday-Sunday week and optional location.
  Returns `200 { "mode", "published", "shifts", "warnings",
  "assignedPublished", "openPublished", "unassignedDeleted",
  "unassignedRemaining" }` (`published` total newly published; `shifts`
  published records; `warnings: []`):
  - `"assigned"`: validate/publish only assigned drafts (employeeId not
    null) with existing timing, active-employee, conflict and pairwise
    overlap checks; unassigned drafts remain `draft` untouched;
    `assignedPublished` = newly published assigned count, `openPublished: 0`,
    `unassignedDeleted: 0`, `unassignedRemaining` = unassigned draft count in
    scope.
  - `"assigned_and_delete_unassigned"`: validate/publish assigned drafts as
    above and delete all unassigned drafts in scope. If any unassigned draft
    in scope has linked timesheet entries, reject `409 { error }` with zero
    changes (no publishes, deletes or notifications). Success:
    `assignedPublished`, `openPublished: 0`, `unassignedDeleted` = count
    deleted, `unassignedRemaining: 0`; notifications only for assigned
    employees.
  - `"all"`: existing semantics: validate all drafts (assigned timing/
    active/conflict/pairwise; unassigned timing) and publish all assigned
    drafts plus unassigned drafts as published Open shifts; `openPublished` =
    unassigned published count, `assignedPublished`, `unassignedDeleted: 0`,
    `unassignedRemaining: 0`; notifications only for assigned employees.
  - All updates/deletes/notifications run in one atomic `db.batch()`; any
    validation failure (`400`/`409`) leaves every draft status, delete and
    notification unchanged (all-or-nothing). Omitted mode with only assigned
    drafts matches legacy publish results; with unassigned drafts it leaves
    them draft.
- UI: clicking **Publish all drafts** in a scope with `unassignedDrafts ===
  0` immediately POSTs with `mode: "assigned"` (no dialog). When any
  unassigned drafts exist in the viewed week/location scope (counts
  unfiltered by search), opens `data-testid="publish-all-dialog"` (role
  dialog, accessible name **Publish all drafts**) with
  `data-testid="publish-all-counts"` exact text `<assigned> assigned
  draft(s), <unassigned> unassigned draft(s)` (singular `draft` for 1) and
  three radios: **Publish assigned shifts only** (value `assigned`, default/
  recommended checked), **Publish assigned shifts & delete unassigned
  drafts** (value `assigned_and_delete_unassigned`), **Publish all (including
  unassigned as Open shifts)** (value `all`); buttons **Confirm publish**
  (`data-testid="confirm-publish-all"`) and **Cancel**. Confirm POSTs `{
  weekStart, ...(locationId? { locationId: Number(locationId) } : {}), mode
  }`; Cancel/Escape/backdrop close with zero requests/changes; errors
  `role="alert"`; success closes, reloads and shows `role="status"`; dialog
  focus-managed, labelled, keyboard accessible, >=40px mobile targets.
  Employees never see button/dialog and receive 403 from API; existing
  assigned-only publish-all flows/tests remain green.

### Test inventory (mapped to ACs)

New Node acceptance tests:
- `tests/acceptance/ac-64-migration-009.test.mjs` — AC-64 migration 009
  schema/index/FK/constraints, six guarded defaults, legacy 001-008 fixture
  preservation, fresh-empty zero, partial baseline/custom/non-baseline
  guards, duplicate/re-run safety, split-statement D1 batch parity.
- `tests/acceptance/ac-64-week-template-data.test.mjs` — AC-64 seed/bootstrap
  exact six defaults/ids/order/idempotency/fresh-only/atomic rollback;
  template route source/RBAC/allow-lists/parameterised store; store CRUD
  validation/ordering/normalized activeDays/updated_at/404/delete; area-delete
  template slot cleanup with/without replacement and atomic rollback.
- `tests/acceptance/ac-65-schedule-templates.test.mjs` — AC-65 pure helper
  active-day/expansion/identity/dedupe/copy-conflict matrix; load-defaults
  route source + store validation/active-day/location/skip/repeat/unassigned/
  no-notifications/atomic rollback/cost-hours neutrality; copy-week route
  source + slots mode/source previous week/exact-slot skip/preservation/
  atomic/repeat/validation and assigned mode matrix (inactive/leave/conflict/
  earlier same-request overlap/unassigned summary); UI/server source
  manager-control/employee-absence assertions.
- `tests/acceptance/ac-66-clone.test.mjs` — AC-66 clone route/store exact
  `{}`/invalid/missing/404, sources assigned/open/draft/published/linked
  timesheet -> same-date unassigned draft preserving fields, no
  notifications/conflicts, source untouched, draft-linked delete guard,
  existing duplicate behavior unchanged, manager `hasLinkedTimesheets` and
  employee privacy/omission.
- `tests/acceptance/ac-67-draft-cards.test.mjs` — AC-67 ScheduleClient source
  assertions for empty-slot attributes/classes/badge, draft quick Delete
  eligibility/hasLinkedTimesheets guard, Copy direct clone, aria-label/title
  tooltips, card body Edit/stopPropagation, preserved drag/drop/Assign/cost/
  hours, mobile day/week actions; globals.css empty-slot dashed/distinct
  styles, desktop no-wrap compact action row and mobile >=40px action targets.
- `tests/acceptance/ac-68-publish-all.test.mjs` — AC-68 route/store source
  contract; publish-all store modes omitted-safe assigned default, assigned-
  only legacy, assigned_and_delete_unassigned success/linked-timesheet 409
  zero-write, all open publish, counts/notifications/location scope,
  timing/overlap/inactive validation-failure atomicity; dialog source
  selectors/counts/labels/default/modes/Cancel-Escape-backdrop/no-request.
- `tests/acceptance/ac-69-phase15-docs.test.mjs` — AC-69 README/runbook/
  AGENTS/planning docs assertions, migration 009 docs, no secrets/hashes/
  generated DB files, no `.skip`/`.only`, service-worker mutation non-cache
  assertions.

New Playwright spec `e2e/38-phase15-schedule-ux.spec.ts`:
1. HTTP API + RBAC contract: 401 unauth / 403 employee on all new/extended
   routes; week-template defaults/CRUD/validation/ordering/normalized
   activeDays/404/area-delete cleanup; load-defaults validation/response/
   dedupe; copy-week validation/empty shapes; clone `{}`/400/404/201 shapes;
   publish-all validation/omitted-safe response.
2. Manager desktop 1280px: Week template dialog from toolbar and Manage shift
   areas (list/defaults/add custom area/edit/delete/validation alert/status/
   reload/Cancel-Escape-backdrop no-write/focus/no overflow); empty-week
   banner with toolbar/banner actions, no auto-populate on week navigation,
   Load default shifts immediate/dedupe/status/cost `$0.00`/hours `0.00 hrs`;
   Copy previous week dialog radios/target/cancel/Escape/backdrop no request/
   slots mode/assigned mode conflict summary with skip.
3. Manager desktop 1280px cards + publish-all: empty-slot
   `data-empty-slot`/class/badge and computed distinct styling vs assigned
   draft/published/open; Copy on every card type -> same-date unassigned
   draft, source untouched, cost/hours unchanged; draft quick Delete success
   and API-error alert no removal; published/linked guards; compact no-wrap
   action row/no overflow/tooltips/aria-labels/focus; card body and Edit open
   Edit dialog; action buttons don't open it; drag/drop Assign preserved;
   publish-all mixed dialog counts/default/three modes/Cancel/Escape/backdrop
   no request/immediate assigned-only legacy/error alert.
4. Manager mobile 390px: manager controls/banner fit; day `mobile-shift` and
   week `deputy-week-block` empty-slot attributes/classes/badge, Copy/Assign/
   Delete(draft) >=40px touch targets, no horizontal overflow, row/block link
   navigation preserved, Copy clone immediate, draft delete, week template/
   copy-week/publish-all dialogs fit 390px/>=40px targets/Cancel/Escape.
5. RBAC employee + unauthenticated: employee `/schedule` renders no manager
   template/load/copy/banner/copy-shift/delete-shift/assign controls;
   unauthenticated `/schedule` redirects `/login`; employee template routes
   403 and unauth 401.

Superseded legacy assertions updated in this acceptance commit (without
weakening/skipping):
- `tests/acceptance/ac-36-data-layer.test.mjs` — local migrations table
  includes `009_phase15_week_shift_templates`; fresh D1 schema table list
  includes `week_template_slots`.
- `tests/acceptance/ac-36-remote-batch.test.mjs` — remote migration reports
  applying `009_phase15_week_shift_templates`; 9 migration batch requests
  (was 8).
- `tests/acceptance/ac-38-bootstrap-health.test.mjs` — fresh production
  bootstrap requires `week_template_slots` (migration 009) and counts
  `week_template_slots: 6`.

Manual validation (not automated): subjective visual review of desktop
1280px and manager mobile 390px empty-slot/compact-card/template/copy/publish
dialogs and touch ergonomics; real handset/screen-reader walkthrough of
dialog roles, announcements, focus order and keyboard activation; post-deploy
read-only D1 verification that migration 009 and the six default template
slots exist with existing data/custom areas/profiles preserved plus live
desktop/mobile template/load/copy/clone/draft delete/publish-all/RBAC smoke
and cleanup.

### Phase 15 — Schedule UX: Default Week Template, copy previous week, one-click clone, draft pruning and publish-all safeguard (VERIFIED PASS)

- **Verified commit:** `b9a24bf955baca7f3aec812d74cef8cc25349b19` on
  `factory/phase-15-schedule-ux` (base `main` `387b2e3`; planning commit
  `d6a7c8e`, acceptance contract + red tests `f26c337`, implementation
  `c161a33`, test-only fixture corrections `b9a24bf`).
- **Independent Verifier evidence:** `.pipeline/verify-b9a24bf.md` (verify
  round 1) — Verdict `PASS`, 0 blocking/material/open findings, 2
  non-blocking advisories A1–A2. Diff range `387b2e3..HEAD`: 37 files,
  +9551/-104 (production `src/` 17 files +2866/-96; `migrations/` 1 file +90;
  tests/E2E 11 files +5164/-4; docs/planning/root 8 files +1431/-4). Commands
  passed at exact HEAD: `git diff --check` (worktree and `387b2e3..HEAD`),
  `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`
  (147/147), `npm run build`, `npm run gate` (147/147), `npm run
  build:worker`, `npm run test:e2e` (184/184 Chromium incl. 7/7
  `e2e/38-phase15-schedule-ux.spec.ts`), targeted Phase 15 Node specs (24/24),
  hygiene scan, and independent migration 009/store/API probes (`db.exec` vs
  split-statement D1 batch parity, fresh-empty zero rows, baseline six
  defaults, custom preservation, duplicate safety, load/copy/clone/publish-all
  behavior and atomicity).
- **ACs verified:** AC-64 Default Week Template model (`week_template_slots`
  schema/index/FK), D1-compatible forward-only migration
  `009_phase15_week_shift_templates.sql` (baseline-guarded six defaults,
  fresh-empty zero rows, legacy/custom preservation, split-batch parity),
  seed/bootstrap deterministic fresh defaults, manager-only
  `/api/week-template` CRUD/validation/RBAC/parameterised store and atomic
  area-delete slot cleanup; AC-65 pure expansion/dedupe/conflict helpers,
  manager-only `/api/schedule/load-defaults` (active-day expansion into
  unassigned drafts, exact-slot skip, repeated-load dedupe, no notifications,
  atomic rollback, location targeting) and `/api/schedule/copy-week` (`slots`/
  `assigned` modes, previous-week source, preservation, inactive/leave/conflict
  unassigned summaries, earlier same-request overlap, atomicity), Week
  template dialog from toolbar/Manage shift areas, toolbar/banner Load and
  Copy controls with no auto-populate and accessible confirm/radios/errors;
  AC-66 manager-only `/api/shifts/{id}/clone` creating same-date unassigned
  `draft` copies from any source without conflict/notification/linked-
  timesheet block, existing duplicate unchanged, manager `hasLinkedTimesheets`
  with employee privacy, Copy action on every desktop/mobile card; AC-67
  lighter/dashed `data-empty-slot="true"` empty-slot cards with badge and
  distinct styles, eligible draft quick Delete (`hasLinkedTimesheets ===
  false`) with error/no-removal and published/linked guards, compact no-wrap
  desktop actions/tooltips/aria-labels, card-body Edit, preserved drag/drop/
  Assign/cost/hours, manager mobile ≥40px targets and zero overflow at 390px;
  AC-68 `POST /api/shifts/publish-all` optional `mode` (`assigned` default
  safe / `assigned_and_delete_unassigned` / `all`), counts/return shape,
  linked-timesheet 409 zero writes, validation-failure atomicity and single
  notification/update/delete batch, ScheduleClient mixed-draft counts dialog
  with three options and assigned-only default/recommended,
  Cancel/Escape/backdrop no-op; AC-69 docs (`README.md`,
  `docs/CLOUDFLARE_DEPLOYMENT.md` migration 009 fresh-empty/baseline/custom/
  forward-only rollback/live verification/smoke, `AGENTS.md` migrations
  001–009/routes, planning docs), new Node/Playwright coverage and superseded-
  assertion updates without weakening, cumulative AC-1..AC-63 regression
  intact.
- **Test-fixture corrections (`b9a24bf`, test-only):** AC-68 portable
  `SqlStatement.first()` missing-row expectation corrected from `undefined` to
  `null`; E2E copy-week conflict fixture corrected to overlap source `09:00–
  13:00` (`10:00–14:00`) so the intended hard-conflict scenario is exercised.
  Both diffs inspected; no assertions weakened/skipped.
- **Tasks complete:** P15-T1, P15-T2, P15-T3, P15-T4, P15-T5, and the
  acceptance/implementation/verification portions of P15-T6 (verified through
  RYA-105 → RYA-106 → RYA-107 PASS). Release portion of P15-T6 remains pending
  Board release gate.
- **Verify ⇄ fix rounds used:** 0 of max 3 (round 1 passed).
- **Non-blocking advisories carried forward:** A1 — `WeekTemplateDialog.tsx`
  rejects `endTime <= startTime` with "End time must be after start time", so
  the manager UI cannot save an overnight template slot even though API/store
  accept any different start/end with span ≤24h; Phase 15 has no overnight
  shifts and this is non-blocking, optional future hardening. A2 — planning
  status lines were pre-implementation; resolved by this docs PASS record.
- **Release (completed 2026-12-30):** Board approved release gate via
  interaction `1119596d-1678-4328-95bc-91b7c17a0093` (accepted
  2026-12-30T12:27:06Z). Docs PASS record `ff18833` pushed to `main`
  (`387b2e3..ff18833`); GitHub Actions deploy run `52749882006` green after
  re-run (attempt 2: gate → remote D1 migration
  `009_phase15_week_shift_templates` applied `2026-12-30T12:32:11.830Z` →
  build/deploy `digipark` → `smoke:live`). Read-only D1 verification
  (`.pipeline/live-phase15-d1-final.json`): migrations 001–009 recorded,
  exactly six expected default template slots with exact times/breaks/active
  days, `week_template_slots` schema/index `idx_week_template_slots_area`,
  existing 6 areas/1 location/3 pay categories/24 active profiles/3
  pre-existing 2026-12-29 shifts (ids 34–36)/2 pre-existing manager sessions
  (`33`, `71`) preserved, 0 leftover test data. Live HTTP API (16 checks,
  `.pipeline/live-phase15-api.log`) and desktop 1280×800 + manager mobile
  390×844 UI (16 checks, `.pipeline/live-phase15-ui.log`) verification on
  `https://digipark.digipark.workers.dev` passed (RBAC 401/403, template
  CRUD/validation, Load default shifts 36 drafts, repeated dedupe 0/36,
  cost `$0.00`/`0.00 hrs`, Copy previous week slots/assigned conflict summary,
  clone unassigned draft, draft quick Delete, publish-all modes/counts/default
  assigned-only, mobile ≥40px targets/no overflow, employee control privacy)
  and cleaned up restoring baseline. First UI smoke attempt hit a smoke-script
  assertion bug (expected assigned draft to lack quick Delete, contradicting
  AC-67 and E2E); smoke assertion corrected and rerun passed 16/16. Remaining
  human follow-up: subjective visual, keyboard and screen-reader review.
