# Wayfinder Map

## Destination

See [SPEC.md](SPEC.md#destination): **harbourline**, a single-business,
Deputy-inspired workforce app focused on Rostering, Timesheets and Australian
payroll-ready Payroll, with lightweight HR, team messaging and news feed,
available as a desktop website and installable mobile PWA.

## Frontier

Phase 11 production staff onboarding and confirmed self-service account
changes (RYA-78): Board approved the Zone 1 plan (`316fe96e-0f2c-45c7-968a-
53652c00f723`); Independent Verifier PASS at `0341502`
(`.pipeline/verify-0341502.md`, AC-47–AC-50 + cumulative regression, 0 open
findings, advisories A1–A4 non-blocking). Awaiting Board release gate for
merge/push to `main`, Cloudflare deploy and one-time production D1
provisioning of the 24 accounts.

## Blocked

None. (Board release gate confirmation is a waiting gate, not a blocker.)

## Fog

None. Planning details are pinned in `SPEC.md` (AC-1–AC-50),
`ANSWERS.md` (Q-001–Q-014), `ROADMAP.md` (phases 1–11) and `TASKS.md`.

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
