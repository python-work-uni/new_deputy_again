# Wayfinder Map

## Destination

See [SPEC.md](SPEC.md#destination): **harbourline**, a single-business,
Deputy-inspired workforce app focused on Rostering, Timesheets and Australian
payroll-ready Payroll, with lightweight HR, team messaging and news feed,
available as a desktop website and installable mobile PWA.

## Frontier

Phase 13 — employee strip assigned-hours counter and single baseline
`Digipark Sydney` location (RYA-95) — is IN PROGRESS in Zone 2. Board answers
to all seven clarification questions are recorded in `ANSWERS.md` Q-016
(interaction `14b1437e-c8fb-4e5e-8d69-8e788621eee3`, answered 2026-12-28):
viewed Schedule week; paid time minus unpaid break; draft + published assigned
shifts; counter follows location filter; desktop drag-and-drop strip only;
nearest 0.01 hrs with two decimals + `hrs`; no special overnight handling; one
baseline location named `Digipark Sydney` with manager add-location flow
retained. Board approved the Zone 1 plan (`SPEC.md` AC-56–AC-58,
`ROADMAP.md` Phase 13, `TASKS.md` P13-T1..P13-T4; interaction
`e7184633-c0c2-4d6e-ada4-cd7351fa0f04`, accepted 2026-12-28T11:20:13Z). Zone 2
execution is under way on branch
`factory/phase-13-hours-counter-digipark-sydney` (Acceptance → Implement →
Independent Verifier; release behind a separate Board gate).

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

None. (Zone 2 runs the phase chain; release remains gated on Independent
Verifier PASS and explicit Board approval.)

## Fog

None for Phase 13; planning details are pinned in `SPEC.md` (AC-1–AC-58),
`ANSWERS.md` (Q-001–Q-016), `ROADMAP.md` (phases 1–13) and `TASKS.md`.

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
