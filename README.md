# harbourline

**harbourline** is a local-first workforce management app for a single Australian
business, seeded as **Kestrel Pavilion**. It covers rostering, timesheets,
Australia payroll-ready payroll, lightweight HR, team messaging and a news feed
over time, built with Next.js App Router, TypeScript, Tailwind CSS 4 and SQLite
(`node:sqlite`). Everything runs locally with Node 24/npm — no external
accounts, API keys or cloud services.

This repository currently implements **Phase 1** and **Phase 2** (Phase 2
awaiting independent verification): the seeded single-business foundation,
authentication/sessions, server-side RBAC, manager staff/HR management, business
settings with locations/areas, the desktop and mobile design shells and PWA
baseline, plus Phase 2 rostering — manager Week-by-Area schedule and shift
draft/publish workflow, employee Calendar and read-only team schedule, open
shifts, weekly/date-specific availability, leave requests and balances, shift
offers and swaps with manager review, and per-user notifications.

## Quick start

```bash
npm install
npm run db:reset
npm run dev
```

Open <http://localhost:3000/login> and sign in with a demo account below.

The SQLite database is stored at `data/harbourline.db` by default (gitignored)
and is created/migrated/seeded automatically on first use. Override the path
with the `DATABASE_PATH` environment variable:

```bash
DATABASE_PATH=.tmp/local-dev.db npm run db:reset
DATABASE_PATH=.tmp/local-dev.db npm run dev
```

## Demo credentials

The seeded business is **Kestrel Pavilion** (`Australia/Sydney`, `AUD`, week
starts Monday) with locations **Kestrel Pavilion** and **North Quay** and areas
Floor Lead (`#40406d`), Guest Desk (`#1f77bc`), Reception (`#108f6e`) and
Kitchen (`#ba4993`). All seeded accounts use the password **`demo1234`**.

| Email | Name | Role | Employment | Area | Rate (AUD/hr) |
| --- | --- | --- | --- | --- | --- |
| `maya@kestrel.test` | Maya Lin | manager | full-time | Floor Lead | $45.00 |
| `owen@kestrel.test` | Owen Patel | employee | full-time | Floor Lead | $32.50 |
| `tessa@kestrel.test` | Tessa Brooks | employee | part-time | Guest Desk | $30.00 |
| `liam@kestrel.test` | Liam Novak | employee | casual | Guest Desk | $29.50 |
| `sora@kestrel.test` | Sora Chen | employee | casual | Guest Desk | $29.00 |
| `nadia@kestrel.test` | Nadia Reyes | employee | part-time | Reception | $28.50 |
| `rianna@kestrel.test` | Rianna Pereira | employee | casual | Kitchen | $27.00 |
| `vincent@kestrel.test` | Vincent Chen | employee | full-time | Kitchen | $28.00 |
| `elizabeth@kestrel.test` | Elizabeth Petrova | employee | full-time | Floor Lead | $33.00 |

Full-time and part-time accounts start with 20 annual / 10 sick leave days;
casual accounts start with 0 / 0. Manager-created staff default to the demo
password `demo1234` in Phase 1 (password reset flows arrive later).

## Demo walkthrough

1. Run `npm run db:reset` and `npm run dev`.
2. Sign in as manager `maya@kestrel.test` / `demo1234`.
3. Open **Staff** to search/filter the directory, add or edit a staff member
   (rate entered in AUD, stored as integer cents), and deactivate/reactivate an
   employee. The last active manager cannot be deactivated.
4. Open **Settings** to edit the business name/timezone/currency/week start and
   add, edit or delete locations and areas. In-use locations/areas cannot be
   deleted.
5. Open your **Account menu** → **Profile** to edit your preferred name/phone
   or change your password (current password required). Sign out.
6. Sign in as employee `owen@kestrel.test` / `demo1234`: the desktop/mobile nav
   shows employee-appropriate links only, `/staff` and `/settings` redirect
   away, and **Profile** self-service works. Open **Payroll** to see the
   employee payslip placeholder.
7. Resize to ~390px (or use a handset viewport) to review the mobile shell:
   lilac ground, white 16px cards, floating pill bottom nav and manager/employee
   tasks via the Account menu.

### Phase 2 walkthrough (rostering, leave, offers/swaps, notifications)

1. `npm run db:reset && npm run dev`, then sign in as manager
   `maya@kestrel.test` / `demo1234` and open **Schedule**.
2. Use **Add shift** to create a draft or published shift (or an unassigned
   open shift), edit/duplicate/delete it from the edit dialog, and use
   **Publish all drafts** to publish the viewed week. Drafts are manager-only.
   Hard overlap and approved-leave conflicts return an in-dialog alert;
   availability mismatches save with a visible **Warning** marker and legend
   count. Published shifts with a linked timesheet entry cannot be deleted.
3. As manager, review the **Open shifts** section to approve a pending request
   or directly assign an active employee; **Offers and swaps** shows accepted
   offers/swaps awaiting a decision. The review dialogs compare shift slots,
   accept an optional manager note and block conflicted approvals with no
   partial changes.
4. Sign in as employee `owen@kestrel.test` / `demo1234`: **Calendar** shows only
   your published shifts for the selected week (times, break, duration, area,
   location, status, offer/swap pending markers, totals), **Home** lists upcoming
   published shifts, and **Schedule** shows the read-only team Week-by-Area view.
   Use **Offer shift** to offer a shift to the whole location or a named
   coworker, or **Request swap** with another coworker's published shift.
5. Open **Availability** to set recurring weekly availability per weekday and
   add date-specific unavailable blocks; these persist and appear as markers to
   managers and on the calendar.
6. Open **Leave** to request Annual, Sick/Personal or Unpaid leave, see balances
   and history, and cancel a pending/approved request. As manager, approve or
   decline with an optional note; approval deducts inclusive days, rejects
   overlaps or insufficient balance, shows approved leave on schedule/calendar
   and blocks shift assignment.
7. Notifications: the desktop header **Notifications** bell shows an unread
   badge and opens a newest-first popover; opening marks own notifications read
   and persists across reload. At mobile widths the control navigates to
   `/notifications`; users only ever see their own notifications.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Production build. |
| `npm run start` | Start the production server (e.g. `npm run start -- -p 3107`). |
| `npm run lint` | ESLint. |
| `npm run typecheck` | TypeScript `tsc --noEmit` (strict). |
| `npm test` | Node test runner (`node --test`), including `tests/acceptance`. |
| `npm run gate` | `npm run lint && npm run typecheck && npm test && npm run build`. |
| `npm run test:e2e` | Playwright E2E against an isolated production server/DB. |
| `npm run db:reset` | Drop, recreate and deterministically seed the SQLite database. |

Playwright runs one production server on `http://localhost:3107` using
`DATABASE_PATH=.tmp/e2e/harbourline-e2e.db`; it resets the DB, builds and
starts the app automatically. Specs run serially and clean up mutated seeded
records.

## Authentication and security

- Passwords are hashed with Node `scrypt` and a unique random salt per user;
  verification uses a timing-safe comparison. Plaintext passwords are never
  stored or returned.
- Login creates a server-side session row whose token is stored only as a
  SHA-256 hash, with an expiry (30 days) and revocation timestamp.
- The session cookie is named **`harbourline_session`** and is set `HttpOnly`,
  `SameSite=Lax`, `Path=/`, with `Max-Age`; it is `Secure` in production.
- Logout revokes the server-side session and clears the cookie. Expired,
  revoked and deactivated-user sessions are rejected by every page and API
  guard.
- Unauthenticated page requests redirect to `/login`; unauthenticated `/api/*`
  requests return `401` JSON. Invalid credentials always return the same generic
  error, regardless of whether the email exists or the account is deactivated.
- RBAC is enforced server-side: managers manage staff, settings, locations and
  areas; employees can read their own profile, edit only preferred name/phone
  and change their own password. Employee attempts at manager APIs return
  `403` JSON with no data changes.
- All SQL uses parameterised statements, multi-record writes use SQLite
  transactions, and API validation errors use the consistent
  `{ "error": "..." }` shape with `400/401/403/404/409` statuses and no stack
  traces, hashes or tokens.
- There is no public signup, tenant creation or organisation switcher; the app
  serves the single seeded business only.

## PWA baseline

- `/manifest.webmanifest` is public and exposes the name `harbourline`,
  standalone display, taste theme/background colours and 192px, 512px and
  maskable PNG icons under `/public/icons/`.
- `/sw.js` is served at scope `/` and registers from the app in production. The
  Phase 1 worker precaches the offline shell page (`/offline`), manifest and
  icons, and serves `/offline` as a navigation fallback when disconnected. It
  does **not** cache authenticated data or `/api/*` responses yet; offline
  read-only schedule/timesheet caching and per-user cache clearing are planned
  for Phase 5.
- Fonts are self-hosted via `@fontsource/inter` and `@fontsource/roboto`; the
  app makes no external requests at runtime.
- Design tokens live as CSS custom properties on `:root` in
  `src/app/globals.css` (`--hl-desktop-*` and `--hl-mobile-*`). Desktop uses
  Inter with a 64px top bar and flat active tab; mobile (<=767px) uses Roboto,
  a lilac ground, white 16px cards and a floating pill bottom nav.

## Project structure

```text
src/app/                 App Router pages, route handlers, manifest, offline page
src/app/(app)/           Authenticated shell routes (/home, /schedule, /calendar,
                         /availability, /leave, /notifications, /timesheets,
                         /team, /payroll, /profile, /staff, /settings)
src/components/          Client components (AppShell with notification bell,
                         ScheduleClient, CalendarClient, AvailabilityClient,
                         LeaveClient, NotificationsClient, StaffClient,
                         SettingsClient, ProfileClient, LoginForm, Modal)
src/lib/                 SQLite db/migrations/seed, password hashing, sessions,
                         guards, validation, API errors and data stores; Phase 2
                         domain helpers (rostering, schedule/availability/leave/
                         offers/swaps/notifications stores, rostering-http)
scripts/reset-db.ts      npm run db:reset entry point
public/                  sw.js and PWA icons
tests/acceptance/        Node acceptance tests (AC-1, AC-34, etc.)
e2e/                     Playwright acceptance specs and support helpers
```

## Phase scope notes

Phase 2 is implemented on `factory/phase-2-rostering` and awaits independent
verification. The `timesheet_entries` table in migration `002_phase2_rostering`
is only a minimal groundwork hook so published shifts with a linked timesheet
entry cannot be deleted (AC-10); `timesheets` contain no clock-in UI, approval
workflow or payroll calculations yet. Routes `/timesheets`, `/team` and
`/payroll` remain tasteful placeholders for later phases so navigation has no
dead ends. Do not expect clock-in, pay-run finalisation, news/messaging or
offline data caching yet — those arrive in Phases 3–5 per `ROADMAP.md` and
`SPEC.md`.

All work in this repository is local-only until explicit Board approval; do not
push, open a PR or merge.
