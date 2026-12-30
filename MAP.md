# Wayfinder Map

## Destination

See [SPEC.md](SPEC.md#destination): **harbourline**, a single-business,
Deputy-inspired workforce app focused on Rostering, Timesheets and Australian
payroll-ready Payroll, with lightweight HR, team messaging and news feed,
available as a desktop website and installable mobile PWA.

## Frontier

Phase 15 schedule workflow UX (RYA-104) is COMPLETE and released (main deploy
of `ff18833`; GitHub Actions run `52749882006` green after re-run (attempt 2)
with migration `009_phase15_week_shift_templates` applied
`2026-12-30T12:32:11.830Z` → build/deploy `digipark` → `smoke:live`). Board
accepted the Zone 1 plan and pinned defaults (`ANSWERS.md` Q-018) via
interaction `813a28d6-417d-4dfb-ae69-7200c667296e` (accepted
2026-12-30T10:46:34Z) and approved the release gate via interaction
`1119596d-1678-4328-95bc-91b7c17a0093` (accepted 2026-12-30T12:27:06Z).
Independent Verifier PASS at `b9a24bf` (round 1; `.pipeline/verify-b9a24bf.md`,
AC-64–AC-69 + cumulative regression AC-1..AC-63, 0 open findings, 2
non-blocking advisories A1–A2); RYA-105 → RYA-106 → RYA-107 chain complete,
PR-readiness merge-ready (147/147 Node tests, 184/184 Playwright E2E). Branch
`factory/phase-15-schedule-ux` from `main` `387b2e3` (planning `d6a7c8e`,
acceptance contract + red tests `f26c337`, implementation `c161a33`,
test-only fixture corrections `b9a24bf`, docs PASS record `ff18833`). Shipped
defaults and behavior: `week_template_slots` + D1 migration 009 with six
editable default slots (Manager/Supervisor Mon–Fri; Birthday Party Fri–Sun;
other baseline areas Mon–Sun 09:00–17:00 break 30); manager-only
`/api/week-template` CRUD and Week template dialog; explicit
`POST /api/schedule/load-defaults` (duplicate-skipped, no auto-create on week
navigation, first/default location when All locations selected);
`POST /api/schedule/copy-week` modes `slots` (default) / `assigned` with
skip-existing and conflict/unassigned summary; one-click
`POST /api/shifts/{id}/clone` as unassigned draft + Copy button on every
desktop/mobile shift card; lighter/dashed empty-slot draft cards with
`data-empty-slot="true"`, `hasLinkedTimesheets`, one-click draft Delete and
compact accessible actions; and `publish-all` modes (`assigned` default safe,
`assigned_and_delete_unassigned`, `all`) with counts dialog defaulting to
Publish assigned shifts only; optional "Copy to other days…" picker deferred/
out of scope. Read-only D1 verification confirmed migrations 001–009, exactly
the six expected default template slots, schema/index
`idx_week_template_slots_area`, preserved 6 areas/1 location/3 pay
categories/24 active profiles/3 pre-existing 2026-12-29 shifts/2 pre-existing
manager sessions (`33`, `71`), and 0 leftover test data. Live HTTP API (16
checks) and desktop 1280×800 + manager mobile 390×844 UI (16 checks) passed
and cleaned up restoring baseline. Remaining human follow-up: subjective
visual, keyboard and screen-reader review.

Phase 14 manager-only Pay Categories page, default categories and mass
employee assignment (RYA-99) is COMPLETE and released (main deploy of
`ab24253`; GitHub Actions run `52715989091` green with migration
`008_phase14_pay_categories` applied `2026-12-30T08:57:20.459Z` →
build/deploy `digipark` → `smoke:live`). Board answered ten clarification
questions (interaction `2bc7015d-7aac-4fd9-a4ed-7967243e966b`, `ANSWERS.md`
Q-017): defaults `Casual` ($33.05/$46.00/$72.00 Normal/Sunday/Public
holiday), `Part-time(Employees)` ($0/$0/$0), `Part-time(Managers)`
($0/$0/$0); Normal/Sunday/Public-holiday rates only; category is source of
truth for assigned staff hourly rate and drives Schedule cost + Payroll
(uncategorized staff keep existing behavior); one category per employee with
checklist mass assignment; no auto-assignment on migration/seed; delete with
replacement or unassign (last category protected); standalone manager-only
`/pay-categories` page. Board approved the Zone 1 plan (`SPEC.md`
AC-59–AC-63, `ROADMAP.md` Phase 14, `TASKS.md` P14-T1..T5; interaction
`2e442344-d45d-4e87-a5fd-e547110fbf46`, accepted 2026-12-30T07:37:30Z) and
approved the release gate (interaction `c8599721-3272-441c-b993-9fd6cd67110e`,
accepted 2026-12-30T08:54:14Z). Independent Verifier PASS at `13fdbc1`
(round 1; `.pipeline/verify-13fdbc1.md`, AC-59–AC-63 + cumulative regression
AC-1..AC-58, 0 open findings, 2 non-blocking advisories A1–A2); RYA-100 →
RYA-101 → RYA-102 chain complete, PR-readiness merge-ready. Read-only D1
verification confirmed migrations 001–008, exactly the three default
categories with exact rates, 24 profiles unassigned with 0 orphaned refs,
and preserved pre-existing 4 staff `$33.05` rates, 3 pre-existing 2026-12-29
shifts and 2 pre-existing manager sessions (`33`, `71`). Live HTTP API (23
checks) and desktop 1280×800 + manager mobile 390×844 UI (13 checks)
verification passed and cleaned up restoring the baseline. Remaining human
follow-up: subjective visual, keyboard and screen-reader review.

Phase 13 employee strip assigned-hours counter and single baseline
`Digipark Sydney` location (RYA-95) is COMPLETE and released (main deploy of
`297941e`; GitHub Actions run `52297571591` green with migration
`007_phase13_location` applied at `2026-12-28T12:46:22.554Z` → build/deploy
`digipark` → `smoke:live`). Board approved the Zone 1 plan
(`e7184633-c0c2-4d6e-ada4-cd7351fa0f04`, accepted 2026-12-28T11:20:13Z) after
the seven clarification answers (`ANSWERS.md` Q-016, interaction
`14b1437e-c8fb-4e5e-8d69-8e788621eee3`), and approved the release gate
(`be3feba2-2a19-4257-9c35-0bbe6141eebc`, accepted 2026-12-28T12:42:32Z).
Independent Verifier PASS at `8dfaaff` (`.pipeline/verify-8dfaaff.md`,
AC-56–AC-58 + cumulative regression AC-1..AC-55, 0 open findings, advisories
A1–A2 non-blocking); RYA-96 → RYA-97 → RYA-98 chain complete. Read-only D1
verification confirmed exactly one location `Digipark Sydney` id 1
(`1 Harbour Esplanade`, NSW), legacy `Kestrel Pavilion`/`North Quay` rows
gone, 24 users/profiles aligned to the manifest on location 1 (0 mismatches),
6 default areas and 0 orphaned location references; live HTTP API (20 checks)
and desktop/mobile UI (22 checks) verification passed and was cleaned up
restoring the single `Digipark Sydney` baseline. Remaining human follow-up:
subjective visual, keyboard and screen-reader review.

Phase 12 manager schedule cost, configurable shift areas and drag-and-drop
assignment (RYA-84) is COMPLETE and released (main deploy of `69c6073`;
GitHub Actions run `52210276015` green with migration `006_phase12_schedule_areas`
→ build/deploy `digipark` → `smoke:live`). Board approved the Zone 1 plan
(`0458b0e1-930c-4bc4-9587-40e670f5a7e5`, accepted 2026-12-28) after the seven
clarification answers (`ANSWERS.md` Q-015, interaction
`5a93b57d-e798-4779-9a19-c3f9ab9dce2d`), and approved the release gate
(`4f76ebe5-8107-4f5f-befb-357174451232`, accepted 2026-12-28T02:32:14Z).
Independent Verifier PASS at `029caa6` (`.pipeline/verify-029caa6.md`,
AC-51–AC-55 + cumulative regression AC-1..AC-50, 0 open findings, advisories
A1–A2 non-blocking); RYA-85 → RYA-86 → RYA-87 chain complete. Read-only D1
verification confirmed six default areas, 24 accounts/profiles intact and
0 orphaned area references; live HTTP + desktop/mobile UI checks passed and
were cleaned up. Remaining human follow-up: subjective visual, keyboard and
screen-reader review. Phase 11 (RYA-78) is released and the 24 production
accounts are provisioned (main `1185135`).

## Blocked

None.

## Fog

None. Planning details are pinned in `SPEC.md` (AC-1–AC-69), `ANSWERS.md`
(Q-001–Q-018), `ROADMAP.md` (phases 1–15) and `TASKS.md` (Phase 15 released
2026-12-30 at `ff18833`).

## Completed

- [x] [Workspace and tenancy model](ANSWERS.md#q-001-workspace-and-tenancy-model) (`Q-001`) — single seeded business (Kestrel Pavilion), multiple locations, staff logins, no signup/multi-tenant.
- [x] [Payroll depth and region](ANSWERS.md#q-002-payroll-depth-and-region) (`Q-002`) — Australia payroll-ready calculation with payslips/CSV; no statutory lodgement.
- [x] [Tech stack and persistence](ANSWERS.md#q-003-tech-stack-and-persistence) (`Q-003`) — Next.js + TypeScript + SQLite, self-contained local app.
- [x] [HR and module scope](ANSWERS.md#q-004-hr-and-module-scope) (`Q-004`) — lightweight HR plus team messaging and news feed; no deeper HR/tasks/AI.
- [x] [PWA offline behaviour](ANSWERS.md#q-005-pwa-offline-behaviour) (`Q-005`) — offline shell + cached schedule/timesheets, online-only writes.
- [x] [Additional must-haves or exclusions](ANSWERS.md#q-006-additional-must-haves-or-exclusions) (`Q-006`) — none provided.
- [x] [Design language and reference screens](ANSWERS.md#q-007-design-language-and-reference-screens) (`Q-007`) — desktop and mobile taste specs extracted from `deputy_extract_taste` and the Deputy reference screenshots.
- [x] [Access surfaces and browser targets](ANSWERS.md#q-008-access-surfaces-and-browser-targets) (`Q-008`) — mobile installable PWA and desktop website on any modern browser.
- [x] [Payroll-ready calculation defaults](ANSWERS.md#q-009-payroll-ready-calculation-defaults) (`Q-009`) — exact rules for day splits, overtime/penalties, super, PAYG estimate, adjustments and locking.
- [x] [Seed demo workspace and credentials](ANSWERS.md#q-010-seed-demo-workspace-and-credentials) (`Q-010`) — Kestrel Pavilion business, locations, areas, demo accounts/rates and seed contents.
- [x] [Cloudflare hosting and deployment decisions](ANSWERS.md#q-011-cloudflare-hosting-and-deployment-decisions) (`Q-011`) — Workers + D1, Workers Free, `digipark.workers.dev`, private manager bootstrap, auto-deploy after Independent Verifier PASS.
- [x] [Employee Home clock card refinement](ANSWERS.md#q-012-employee-home-clock-card-refinement-rya-62) (`Q-012`) — role+time only, earliest shift auto clock-in, unscheduled reveal, remove clock-notes UI, employee Home mobile+desktop.
- [x] [Manager mobile UI/UX parity](ANSWERS.md#q-013-manager-mobile-uiux-parity-rya-66) (`Q-013`) — manager mobile only; same simplified clock card; 4-tab pill + drawer + Home links; all manager routes; same theme/festive preferences.
- [x] [Production staff onboarding and self-service account changes](ANSWERS.md#q-014-production-staff-onboarding-and-self-service-account-changes-rya-78) (`Q-014`) — 24 listed accounts only; reuse manager01→digipark@ and keep ryan@ as RYAN; first-name lowercase emails; exact `Demo1234` for them and new Staff; in-app confirm + current password; all-session sign-out; blank last names for single-word names; safe placeholder profiles.
- [x] [Manager schedule cost, shift areas and drag-and-drop assignment](ANSWERS.md#q-015-manager-schedule-cost-shift-areas-and-drag-and-drop-assignment-rya-84) (`Q-015`) — six unique fixed areas replacing legacy defaults; reassignment-aware delete; inline Schedule + Settings area management; base-rate all-assigned daily/weekly cost; desktop columns + mobile selected day/week; desktop drag-and-drop with accessible fallback; empty cell opens prefilled Add shift dialog.
- [x] [Employee strip assigned-hours counter and Digipark Sydney baseline location](ANSWERS.md#q-016-employee-strip-assigned-hours-counter-and-digipark-sydney-baseline-location-rya-95) (`Q-016`) — viewed week; paid time minus unpaid break; draft+published assigned; follows location filter; desktop strip only; nearest 0.01 `X.XX hrs`; no overnight splitting; one baseline location `Digipark Sydney` with manager-addable locations retained.
- [x] [Pay Categories page, default categories and mass employee assignment](ANSWERS.md#q-017-pay-categories-page-default-categories-and-mass-employee-assignment-rya-99) (`Q-017`) — manager-only `/pay-categories`; three defaults (`Casual` $33.05/$46/$72, Part-time(Employees) and Part-time(Managers) $0); Normal/Sunday/Public-holiday rates only; one category per employee via checklist; category source of truth for Staff/Schedule cost/Payroll; delete with replacement or unassign; no auto-assignment; uncategorized staff unchanged.
- [x] [Schedule page week templates, copy previous week, one-click clone, draft pruning and publish safeguard](ANSWERS.md#q-018-schedule-page-week-templates-copy-previous-week-one-click-clone-draft-pruning-and-publish-safeguard-rya-104) (`Q-018`) — six seeded defaults; template CRUD; explicit load/copy modes with dedupe/conflict summary; clone-as-unassigned-draft; empty-slot/draft quick delete/compact actions; publish-all safeguard modes (approved 2026-12-30, verified PASS at `b9a24bf`).
