# harbourline

**harbourline** is a local-first workforce management app for a single Australian
business, seeded as **Kestrel Pavilion**. It covers rostering, timesheets,
Australia payroll-ready payroll, lightweight HR, team messaging and a news feed
over time, built with Next.js App Router, TypeScript, Tailwind CSS 4 and SQLite
(`node:sqlite`). Everything runs locally with Node 24/npm — no external
accounts, API keys or cloud services.

This repository implements **Phase 1** through **Phase 6**:
the seeded single-business foundation, authentication/sessions, server-side
RBAC, manager staff/HR management, business settings with locations/areas, the
desktop and mobile design shells and PWA baseline, Phase 2 rostering — manager
Week-by-Area schedule and shift draft/publish workflow, employee Calendar and
read-only team schedule, open shifts, weekly/date-specific availability, leave
requests and balances, shift offers and swaps with manager review, and per-user
notifications — Phase 3 time tracking: server-authoritative clock in/out for
scheduled or unscheduled work, accumulating unpaid breaks, clock notes, weekly
employee timesheets with edit/resubmit flows, manager review with filters,
manual entries, approve/reject with required reasons, transactional bulk
approval, pay-run locked reopen guard, and timesheet notifications — Phase 4
Australian payroll: manager payroll settings and public holidays, seeded
2025–26 PAYG estimate brackets and Medicare levy, a pure integer-cent
calculation engine (ordinary/overtime/penalty, super, PAYG and net), draft pay
runs with adjustments and live preview, atomic finalisation with immutable
frozen payslips/snapshots, timesheet locking, own-only employee payslips, CSV
export and `payslip_issued` notifications — Phase 5 team hub: manager news
announcements with create/edit/delete, company channels and 1:1 direct
messages with unread counts, filters and read markers, role-aware manager and
employee dashboards, read-only offline PWA caching with per-user cache
isolation and online-only write blocking, and accessibility/responsive polish
— and Phase 6 employee mobile UI/UX: the Deputy-style employee handset
experience from `docs/deputy-ui-ux-spec.md` (light/dark theme tokens,
floating pill bottom navigation, account drawer, preferences and festive
mode, Home card stack, schedule day list/week grid with expandable month
calendar and shift details, Availability/Leave sheets, Team hub with news
carousel and chat thread overlay, and a New Timesheet sheet).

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
starts Monday) with a single baseline location **Digipark Sydney**
(`1 Harbour Esplanade`, `NSW`) and six fixed shift areas in order: **Manager/Supervisor** (`#40406d`), **Retail**
(`#ba4993`), **Birthday Party** (`#d97706`), **Reception and 7D Cinema**
(`#108f6e`), **Guest Experience** (`#1f77bc`) and **7D** (`#7c3aed`). All
seeded accounts use the password **`demo1234`**.

| Email | Name | Role | Employment | Area | Rate (AUD/hr) |
| --- | --- | --- | --- | --- | --- |
| `maya@kestrel.test` | Maya Lin | manager | full-time | Manager/Supervisor | $45.00 |
| `owen@kestrel.test` | Owen Patel | employee | full-time | Manager/Supervisor | $32.50 |
| `tessa@kestrel.test` | Tessa Brooks | employee | part-time | Guest Experience | $30.00 |
| `liam@kestrel.test` | Liam Novak | employee | casual | Guest Experience | $29.50 |
| `sora@kestrel.test` | Sora Chen | employee | casual | Guest Experience | $29.00 |
| `nadia@kestrel.test` | Nadia Reyes | employee | part-time | Reception and 7D Cinema | $28.50 |
| `rianna@kestrel.test` | Rianna Pereira | employee | casual | Retail | $27.00 |
| `vincent@kestrel.test` | Vincent Chen | employee | full-time | Retail | $28.00 |
| `elizabeth@kestrel.test` | Elizabeth Petrova | employee | full-time | Manager/Supervisor | $33.00 |

Full-time and part-time accounts start with 20 annual / 10 sick leave days;
casual accounts start with 0 / 0. The seeded demo accounts keep the lowercase
`demo1234` password. Newly created Staff accounts default to `Demo1234`
(capital D); change it on first sign-in from **Profile** (or via
`npm run provision:staff` for the 24 production `@digipark.com.au` accounts
below).

## Demo walkthrough

1. Run `npm run db:reset` and `npm run dev`.
2. Sign in as manager `maya@kestrel.test` / `demo1234`.
3. Open **Staff** to search/filter the directory, add or edit a staff member
   (rate entered in AUD, stored as integer cents), and deactivate/reactivate an
   employee. The last active manager cannot be deactivated.
4. Open **Settings** to edit the business name/timezone/currency/week start and
   add, edit or delete locations and areas. In-use locations cannot be deleted;
   deleting an in-use area requires a replacement area and atomically reassigns
   all staff, shifts, clock sessions and timesheet entries before deleting.
5. Open your **Account menu** → **Profile** to edit your preferred name/phone,
   use **Change sign-in email** (editable local part with the fixed
   `@digipark.com.au` domain) and **Change password**. Both credential changes
   require your current password and an explicit in-app confirmation dialog;
   on confirm they update atomically, sign out all active sessions on all
   devices, clear the `harbourline_session` cookie and redirect to `/login`.
   Sign back in with your new password or new email. Preferred name/phone
   saves remain non-signing-out. Sign out.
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

### Phase 3 walkthrough (clock in/out, breaks, timesheets and manager review)

1. Run `npm run db:reset && npm run dev`. The Home page shows a **Clock in /
   out** card with the current business-timezone time (`Australia/Sydney` by
   default). Every write requires the network; when offline the action shows an
   accessible error and is not queued or replayed.
2. Scheduled clock-in: as manager `maya@kestrel.test` / `demo1234`, open
   **Schedule** and add a published shift for Owen (`owen@kestrel.test`) for
   today (for example 09:00–17:00 with a 30-minute unpaid break). Sign in as
   Owen, open **Home**, choose **Scheduled shift**, select today's shift under
   **Today's shift**, add optional notes and click **Clock in**.
3. Active session: the card shows elapsed time, `Working` / `On break`, and
   accumulated break minutes. Use **Start break** / **End break** as many times
   as needed, edit **Clock notes** and **Save notes**, then **Clock out**. The
   server timestamps every action, auto-closes an active break at clock-out, and
   creates a pending timesheet entry with the scheduled shift snapshot, actual
   start/end, break, payable time, variance and late/early indicators.
4. Unscheduled clock-in: choose **Unscheduled shift**, select a location and
   area, then clock in and out. The entry has no scheduled snapshot or variance;
   starting a second active session is refused with a conflict.
5. Employee timesheets: open **Timesheets** as Owen to see your entries grouped
   by Monday–Sunday local weeks with payable totals, Pending/Approved/Rejected
   pills, scheduled vs actual times, variance/late/early markers, notes and
   audit metadata. Pending/rejected entries can be edited (date, start/end,
   unpaid break, notes) with server validation and recomputed payable time;
   rejected entries can be **Resubmit**ted. Approved entries are read-only.
6. Manager review: sign in as Maya and open **Timesheets** to filter by week,
   location, employee or status, edit pending/rejected entries, or use **Add
   manual entry** for a missed shift (same timing/break validation as clock-out;
   employee and location/area must be active/existing). Approve or reject with a
   required reason (the owning employee receives a `timesheet_approved` /
   `timesheet_rejected` notification, with the reason in the rejection body).
   Select pending rows with their checkboxes and use **Approve selected** for an
   all-or-nothing transactional bulk approval.
7. Reopen: an approved entry can be reopened to pending while `pay_run_id` is
   null; a row linked to a finalised pay run (Phase 4 hook, simulated in tests
   via `pay_run_id`) is locked and Reopen is disabled/`409`.
8. Notifications: approved/rejected results are delivered newest-first to the
   owning employee in the existing notification bell / `/notifications` view.
   Only the owning employee receives them.

### Phase 4 walkthrough (payroll settings, pay runs, payslips and CSV)

> **Estimate only:** PAYG withholding and superannuation are deterministic
> estimates for the configured rules. They are **not ATO-certified**, and there
> is no STP/ATO lodgement or bank payment integration. Every payroll screen
> labels PAYG as an estimate only.

1. Run `npm run db:reset && npm run dev`, then sign in as manager
   `maya@kestrel.test` / `demo1234` and open **Payroll**.
2. **Payroll settings:** review/edit the superannuation rate (default `12%`),
   daily overtime threshold (`8` hours), overtime multiplier (`1.5`) and
   weekday/Saturday/Sunday/public-holiday multipliers (`1`, `1.25`, `1.5`,
   `2.5`). Values are stored as integer basis points/minutes; invalid or
   out-of-range input shows an accessible error and writes nothing. The
   **PAYG withholding rules** panel displays the seeded 2025–26 resident
   brackets and 2% Medicare levy with the estimate-only disclaimer.
3. **Public holidays:** the seeded 2026 NSW holidays are listed (New Year's
   Day, Australia Day, Good Friday, Easter Saturday/Sunday/Monday, Anzac Day,
   King's Birthday, Labour Day, Christmas Day, Boxing Day). Use **Add public
   holiday**, **Edit** and **Remove** to maintain dates; duplicate dates are
   rejected with a `409` error in the dialog. Holiday changes affect only draft
   previews and future pay runs.
4. **Approve timesheets:** open **Timesheets** and approve the approved-week
   entries you want to pay (only `approved` entries in the pay period and not
   already included in a finalised run are previewed).
5. **Create a draft pay run:** in **Pay-run builder** choose the period start
   and end (Monday–Sunday by default) and click **Create draft**. The draft
   preview groups included entries per employee with daily ordinary/overtime
   and day-type lines, hourly rate, allowances, deductions, gross, super, PAYG
   estimate and net, plus run totals. Preview, recalculate and adjustments
   never lock or modify timesheets.
6. **Adjustments and recalculation:** use **Add adjustment** to add an
   allowance (adds to gross and taxable gross) or deduction (post-tax, reduces
   net only) per employee, **Edit**/**Remove** existing lines, and
   **Recalculate** after settings/holiday changes. Superannuation is 12% of
   ordinary-time earnings only (excluding overtime and allowances); PAYG is
   annualised by period days, taxed through the seeded brackets plus the
   Medicare levy, then de-annualised. **Delete draft** discards the draft and
   its adjustments without touching timesheets.
7. **Finalise:** use **Finalise pay run** (no confirmation dialog). Finalisation
   runs in one transaction: assigns the next sequential `Run #n`, freezes
   immutable payslips, payslip lines, settings/totals snapshots, sets
   `pay_run_id` on included timesheet entries, and creates one own-only
   `Payslip issued` notification per included employee. A second finalise
   returns `409`; finalised runs cannot be edited, deleted, recalculated or
   re-finalised. Re-running a period excludes already-included entries and
   uses the next run number.
8. **Locked timesheets:** included approved entries can no longer be reopened
   or edited (`409`); unlocked approved entries keep the Phase 3 reopen flow.
9. **Payslips and CSV:** managers can open **View payslip** for any included
   employee and download **Export CSV** for a finalised run (stable 14-column
   header `employee,email,period_start,period_end,ordinary_hours,overtime_hours,ordinary_pay,overtime_pay,allowances,deductions,gross,super,payg,net` with exact 2-decimal AUD values from frozen cents). Later
   settings/holiday edits never change finalised payslips, snapshots or CSV
   output.
10. **Employee view:** sign in as `owen@kestrel.test` / `demo1234` and open
    **Payroll** (or the **Payroll** link in the Account menu). Owen sees only
    his own payslips, opens **View payslip** for the printable/responsive
    payslip (period, rate, hours, line breakdown, adjustments, gross, super,
    PAYG estimate, deductions, net) and receives the `payslip_issued`
    notification in the bell / notifications list. Opening another employee's
    payslip URL returns `404` without leaking data; employees receive `403`
    from manager payroll APIs and never see manager controls.
11. **Offline behaviour:** payroll/pay-run writes require the network and fail
    cleanly when offline with an accessible online-only error; nothing is
    optimistically mutated, queued or replayed. Phase 5 caches only selected
    schedule/calendar/timesheet GET responses read-only per signed-in user.

### Phase 5 walkthrough (team news, messaging, dashboards and offline PWA)

1. Run `npm run db:reset && npm run dev`, then sign in as manager
   `maya@kestrel.test` / `demo1234`. **Home** now shows the manager dashboard:
   today's on-shift and scheduled counts, open shifts, pending approvals
   (leave, accepted offers/swaps awaiting review and timesheets), the
   current-week scheduled hours and labour-cost estimate (published payable
   minutes × employee base rate in integer cents), quick links to Schedule,
   Timesheets, Payroll, Leave and Team, plus the clock card and upcoming
   shifts. Values refresh on reload/actions and never include another role's
   payload.
2. Open **Team** for the news feed and messaging hub. The seeded welcome
   announcement is shown newest-first with author and timestamp. Managers can
   **New announcement**, **Edit** or **Delete** posts (blank/overlong input
   shows an accessible alert and writes nothing); employees see a read-only
   feed with no manager controls.
3. Messaging shows the seeded company **Team** channel and the seeded Maya–Owen
   1:1 direct message with last-message previews, times and per-user unread
   badges. Use the **All / Unread / Direct / Channels** filter chips, open a
   conversation to mark it read (persists across reload), type a message in
   **Message** and click **Send**. **New direct message** starts or reuses a
   canonical 1:1 DM with an active teammate; managers also have **New channel**
   for case-insensitively unique company channels. Non-participants cannot read,
   send or mark another user's DM read, and inactive users cannot be messaged.
4. Sign in as employee `owen@kestrel.test` / `demo1234`: **Home** shows the
   employee dashboard (own week scheduled vs worked minutes, pending
   timesheets/leave/offers/swaps/notifications, clock card and upcoming
   published shifts only — drafts and other employees' data are excluded).
   **Team** shows all company channels plus only Owen's own DMs; employee DMs
   never appear in another user's list and manager channel creation is hidden
   and rejected by the API with `403`.
5. **Offline PWA (production build):** run `npm run build && npm run start`
   (the Playwright suite runs the production build). Sign in, load **Schedule**
   and **Timesheets** online so `/api/schedule` and `/api/timesheets` GET
   responses are cached under the signed-in user's
   `harbourline-user-<id>-v2` cache alongside the `harbourline-shell-v2` shell
   precache. Go offline: a visible offline banner explains that cached data is
   read-only and writes are online-only, cached schedule/timesheet data remains
   available, and every write surface fails with a visible `role="alert"`
   message (no optimistic change, no offline queue or replay). Reconnect and
   reload to refresh the cache; logging out clears all `harbourline-user-*`
   caches (keeping the shell cache) so the next user never sees a prior user's
   cached data.
6. **Accessibility and responsive checks:** verify keyboard focus-visible
   outlines, labelled inputs and named buttons, `aria-pressed` filter chips,
   focus-trapped dialogs (New announcement, Edit announcement, New channel, New
   direct message) that close on Escape/backdrop and restore focus, reduced
   motion, text (not colour-only) status cues, mobile touch targets ≥40px and
   no horizontal overflow at 1280px and 390px. Payroll figures remain
   deterministic **estimates only** (not ATO-certified; no STP/ATO lodgement or
   bank payments).

### Phase 6 walkthrough (employee mobile Deputy UI/UX)

The employee handset UI/UX findings are documented in
[`docs/deputy-ui-ux-spec.md`](docs/deputy-ui-ux-spec.md). The implementation is
scoped to the employee mobile viewport (`<=767px`); desktop, manager views and
login keep the Phase 1–5 design.

1. Sign in as employee `owen@kestrel.test` / `demo1234` at a 390px viewport.
   **Home** shows the sticky Employee top bar, Clock-In card with live time and
   `Start unscheduled shift`, the Shifts card (upcoming preview, `All upcoming
   Shifts` count badge, `Available Shifts`, `Timesheets`), plus Pay, Time off
   and Tasks cards. The floating pill bottom nav exposes Home, Team, Schedule
   and Timesheets only.
2. Tap the top-right avatar to open the account drawer with the signed-in
   profile, BUSINESSES (Kestrel Pavilion) and OPTIONS (Preferences, Payroll,
   Profile, Log out). In **Preferences**, enable **Override theme** then
   **Dark theme** to persist the `#140C2C` dark palette in `localStorage`, or
   enable **Snow**/**Lights** for festive Home decorations.
3. **Schedule** defaults to the Day List with an expandable inline month
   calendar, date stepper, area bands and shift rows; the top bar toggles to
   the 7-column Week Grid with area pills, shift blocks and OPEN/PENDING tags.
   Opening a shift shows the Deputy-style detail rows, `Can't work` for own
   shifts, `Request shift`/`Withdraw request` for open shifts, and a read-only
   view for coworkers.
4. **Availability** shows One off and Recurring cards; the top-bar `+` opens
   the Add availability sheet (`Available`/`Unavailable`, dates, All day
   switch, Repeat dropdown, comment), and recurring rows open the Edit sheet.
   **Leave** shows the empty state, floating `+` FAB and Leave Request sheet.
   **Team** shows the News feed carousel (`See all` full-screen), Messages
   filter chips and channel/DM threads with Back navigation. **Timesheets**
   opens a New Timesheet sheet from the top-bar `+` that creates an employee
   entry via `POST /api/timesheets/self`.
5. New employee routes: `/upcoming` (grouped week cards with totals),
   `/available` (open-shift cards with Requested/Available/Approved pills),
   `/shifts/[id]`, and `/preferences`. Existing employee pages (`/home`,
   `/schedule`, `/availability`, `/leave`, `/team`, `/timesheets`, `/profile`)
   switch to the Deputy components only on employee handsets.

### Phase 11 walkthrough (account onboarding, profile security and names)

1. **Profile security (AC-47):** open `/profile`. The **Change sign-in email**
   section edits only the local part before the fixed visible
   `@digipark.com.au` suffix, and **Change password** sets a new password of at
   least 8 characters. Both require the current password and open an explicit
   in-app confirmation dialog; **Cancel** sends no request and leaves the
   account untouched. **Confirm** calls `POST /api/profile/email` or
   `POST /api/profile/password`, which verifies the current password, updates
   the credential and revokes all active sessions for that user in one atomic
   SQL batch, then clears the `harbourline_session` cookie and redirects the
   browser to `/login`. Old credentials fail sign-in, new credentials succeed,
   and previously issued sessions on other devices are rejected. Preferred
   name/phone edits stay signed in.
2. **Staff defaults and names (AC-48):** newly created Staff accounts default
   to `Demo1234` (capital D) with a fresh salted scrypt hash per account; the
   seeded demo accounts keep the lowercase `demo1234` password. Staff records
   support a blank last name for single-word names such as `Elle`, `DigiPark`
   and `RYAN`; the Staff directory, search, deactivate prompt and `/profile`
   display trimmed names with no stray spaces. First name remains required and
   duplicate-email/validation/RBAC rules are unchanged.
3. **Production provisioning (AC-49 / AC-50):** the one-time deterministic
   provisioning CLI creates the Board-approved 24 named `@digipark.com.au`
   accounts (5 managers, 19 employees) with the `Demo1234` onboarding password
   hashed per account, reusing `manager01@digipark.com.au` as
   `digipark@digipark.com.au` and keeping `ryan@digipark.com.au`, and revokes
   existing sessions in one atomic batch. It refuses re-runs, conflicting target
   emails or baseline drift with zero writes and never prints passwords,
   hashes, tokens or credentials:

   ```bash
   npm run provision:staff -- --local    # isolated local D1 state dry-run
   npm run provision:staff -- --remote   # one-time remote D1 (Cloudflare env)
   ```

   Remote provisioning requires `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID` from the environment and fails closed when either is
   missing. Production never runs `db:reset` or the demo seed and never
   contains lowercase `demo1234` demo accounts; only the Board-approved 24
   named accounts use `Demo1234`, and staff should change it from **Profile**.
   See [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md) for the
   full one-time runbook, atomic/refusal rules and secret handling.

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
| `npm run db:reset` | Drop, recreate and deterministically seed the SQLite database (`demo1234` seeded demo accounts). |
| `npm run provision:staff -- --local\|--remote` | One-time atomic provisioning of the 24 named `@digipark.com.au` accounts. |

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
  and change their own password or sign-in email (with current-password
  verification and all-session sign-out). Employee attempts at manager APIs
  return `403` JSON with no data changes.
- Self-service sign-in emails must be lowercase `@digipark.com.au` addresses
  (validated local part, case-insensitive uniqueness); changing email or
  password revokes every active session for that user atomically and clears
  the session cookie, while preferred name/phone saves remain non-signing-out.
- All SQL uses parameterised statements, multi-record writes use SQLite
  transactions, and API validation errors use the consistent
  `{ "error": "..." }` shape with `400/401/403/404/409` statuses and no stack
  traces, hashes or tokens.
- There is no public signup, tenant creation or organisation switcher; the app
  serves the single seeded business only.

## PWA and offline behaviour

- `/manifest.webmanifest` is public and exposes the name `harbourline`,
  standalone display, taste theme/background colours and 192px, 512px and
  maskable PNG icons under `/public/icons/`.
- `/sw.js` is served at scope `/` and registers from the app in production (the
  dev server stays dev-safe and does not register a stale worker). The Phase 5
  worker precaches the shell cache `harbourline-shell-v2` (`/offline`, manifest
  and icons), deletes stale `harbourline-*` caches on activation and falls back
  to `/offline` for offline navigations.
- The authenticated shell syncs the signed-in user id to the service worker.
  Network-first GET requests only to `/api/schedule`, `/api/calendar` and
  `/api/timesheets` are cached under the per-user cache
  `harbourline-user-<userId>-v2`; successful online responses refresh the cache
  and offline/network failures serve the cached response or a `503` JSON error.
  Mutations (`POST/PUT/PATCH/DELETE`), auth/login and all other API paths are
  never cached or queued.
- Authenticated pages show a `role="status"` offline banner when
  `navigator.onLine === false`. Cached schedule/timesheet views remain
  read-only while offline. Every write surface (clock in/out, breaks, notes,
  timesheets, payroll, news, channels and messages) is blocked offline with a
  visible accessible online-only error, no optimistic mutation and no queued
  replay.
- Logging out clears all `harbourline-user-*` caches (keeping the shell cache)
  and clears the service worker's current user; when the signed-in user changes,
  stale per-user caches for other users are deleted. The app makes no external
  requests at runtime; fonts are self-hosted via `@fontsource/inter` and
  `@fontsource/roboto`.
- Design tokens live as CSS custom properties on `:root` in
  `src/app/globals.css` (`--hl-desktop-*` and `--hl-mobile-*`). Desktop uses
  Inter with a 64px top bar and flat active tab; mobile (<=767px) uses Roboto,
  a lilac ground, white 16px cards and a floating pill bottom nav.

### Phase 12 walkthrough (shift areas, schedule cost, drag-and-drop assignment)

1. **Six fixed default shift areas:** fresh `npm run db:reset` seeds
   `Manager/Supervisor` (`#40406d`), `Retail` (`#ba4993`), `Birthday Party`
   (`#d97706`), `Reception and 7D Cinema` (`#108f6e`), `Guest Experience`
   (`#1f77bc`) and `7D` (`#7c3aed`) in id order. Staff areas are remapped
   deterministically (Maya/Owen/Elizabeth -> Manager/Supervisor,
   Tessa/Liam/Sora -> Guest Experience, Nadia -> Reception and 7D Cinema,
   Rianna/Vincent -> Retail).
2. **Inline area management:** as manager, open **Schedule** and click
   **Manage shift areas** to open the inline panel. It lists every current area
   with `Staff: N · Shifts: N · Clock sessions: N · Timesheets: N` usage and an
   **Add area** form (`Name`, `Colour`). Use the row **Delete** button to open
   the in-app **Delete area** dialog. Unused areas delete directly; in-use
   areas require a **Replacement area** selection, and confirming sends
   `DELETE /api/areas/{id}?replacementAreaId=<id>` which moves staff, shifts,
   clock sessions and timesheet entries to the replacement and deletes the
   area atomically in one batch. The same usage counts and delete dialog are
   available in **Settings -> Areas**, staying in sync with the API.
3. **Daily and weekly schedule cost:** manager `GET /api/schedule` returns
   `costs: { currency: "AUD", dailyCents, weeklyCents }` for all seven dates.
   Per-shift cost is `Math.round(durationMinutes * hourlyRateCents / 60)`
   using the paid shift duration in minutes (end - start - unpaid break, cross
   midnight supported; `durationMinutes` already excludes the break) and the
   assigned employee's current hourly rate; draft and published assigned
   shifts count and open/unassigned shifts are excluded. Location filtering
   scopes totals; employee search and display filters do not. Desktop day
   columns show the formatted AUD daily cost (`$1,234.50`) and the toolbar
   shows the weekly total; manager mobile shows the selected-day daily cost
   plus the weekly total in both day and week views. Employee responses omit
   `costs` and expose no rates or cost UI.
4. **Drag-and-drop and accessible fallback:** on manager desktop the left
   **Employees** list shows active staff. Drag an employee onto an unassigned
   published open shift (immediate open-shift assignment), an unassigned draft
   (PATCH staying draft) or a filled shift (opens the **Reassign shift**
   overwrite confirmation naming current/incoming employee, date, time and
   area; Cancel/Escape make no request; Confirm preserves fields/status).
   Dropping on an empty area cell opens the prefilled **Add shift** dialog
   with employee, date, area and location; nothing is written until Save.
   Every manager shift on desktop and mobile also exposes an accessible
   keyboard/touch **Assign** button opening the **Assign employee** chooser
   with the same semantics and focus restoration, so assignment works without
   drag-and-drop.
5. **Migration 006:** `migrations/006_phase12_schedule_areas.sql` upgrades
   existing databases in-place: legacy rows Floor Lead -> Manager/Supervisor,
   Guest Desk -> Guest Experience, Reception -> Reception and 7D Cinema and
   Kitchen -> Retail keep their ids and all `area_id` references and custom
   areas are preserved, while Birthday Party and 7D are appended only when the
   areas table is non-empty and names are absent. A fresh empty schema inserts
   no area rows; fresh production bootstrap seeds the six areas with manager
   profile Manager/Supervisor. See `docs/CLOUDFLARE_DEPLOYMENT.md`.

### Phase 13 walkthrough (assigned-hours counter and Digipark Sydney baseline)

1. **Desktop employee-strip assigned-hours counter:** on manager desktop
   (1280px and wider; hidden on mobile and employee views), the Schedule
   left-hand employee strip shows an inline `X.XX hrs` assigned-hours counter
   right beside each active employee's name on the same row (drag-and-drop
   stays intact; inactive staff are not shown). Counters cover the viewed
   Monday-Sunday week and count paid hours (paid duration = start-to-end minus
   the unpaid break) for draft and published assigned shifts only; open or
   unassigned shifts, approved leave, unavailable entries and other-week shifts
   are excluded. Totals are scoped by the Schedule location filter (`All
   locations` counts every location, a selected location counts only that
   location) and ignore the employee search box. Values round the total paid
   minutes to the nearest 0.01 hour with exactly two decimals and an `hrs`
   suffix: `0.00 hrs`, `1.00 hrs`, `7.50 hrs`, `7.67 hrs`, and `1m -> 0.02 hrs`.
   Counters refresh live after assignment, reassignment, edits, deletes,
   publishing and week or location changes, and persist across reload.
2. **Single Digipark Sydney baseline location:** fresh `npm run db:reset`
   creates exactly one baseline location, **Digipark Sydney** (`1 Harbour
   Esplanade`, `NSW`, id 1), with all seeded staff attached; the business name
   remains **Kestrel Pavilion**. Existing databases are consolidated by
   migration 007 (`migrations/007_phase13_location.sql`), which moves legacy
   `North Quay` references to the primary baseline location, renames it to
   `Digipark Sydney` in place and deletes `North Quay`, preserving custom
   locations and areas.
3. **Manager-addable locations:** managers can still add, edit and delete
   locations in **Settings -> Locations** (desktop and mobile). **Add
   location** creates a new location through `POST /api/locations`, which
   immediately appears in the Schedule location filter and the Staff primary
   location select; unused locations can be deleted, while in-use locations are
   refused with `409` and no orphaned staff references.

### Phase 14 walkthrough (Pay Categories, mass assignment and category day rates)

1. **Manager-only Pay Categories page:** sign in as a manager and open **Pay
   Categories** from the desktop Primary navigation or the manager mobile
   account drawer (`/pay-categories`; employees are redirected to `/home` and
   unauthenticated visitors to `/login`). The page and all
   `/api/pay-categories` routes are manager-only server-side RBAC.
2. **Default categories and rates:** fresh `npm run db:reset` and fresh
   production bootstrap create exactly three default pay categories in order:
   **Casual** (`$33.05` Normal / `$46.00` Sunday / `$72.00` Public holiday per
   hour, stored as integer cents `3305/4600/7200`),
   **Part-time(Employees)** (`0/0/0`) and **Part-time(Managers)** (`0/0/0`).
   Existing staff — including all seeded, migrated, provisioned and newly
   created staff — start with no pay category (`pay_category_id` NULL) and
   keep their existing hourly rates; there is no auto-assignment by employment
   type or role. Migration 008 (`migrations/008_phase14_pay_categories.sql`)
   creates `pay_categories`, adds nullable
   `employee_profiles.pay_category_id` with an index, inserts the defaults only
   when a baseline business row exists and is duplicate-guarded/forward-only;
   fresh empty schema inserts zero category rows.
3. **Create, edit and delete:** managers can add categories (name + Normal,
   Sunday and Public holiday AUD/hr rates) and edit any category including the
   defaults; rates display in AUD/hr such as `$33.05/hr`. Each employee belongs
   to at most one category. A category in use cannot be deleted without choosing
   a **replacement category** (staff move to it and its Normal rate) or
   explicitly selecting **Leave employees unassigned** (staff become
   uncategorized and keep their last synced rate); deleting an unused category
   needs no choice. The last remaining category cannot be deleted (visible
   error), and Cancel/Escape/backdrop close the dialog without a request.
4. **Mass assignment and Staff sync:** each category row exposes an **Assign
   employees** checklist of staff with name, email and current category
   context. Tick or untick employees and save one atomic PUT to set that
   category's exact membership: ticked employees are assigned/moved and synced
   to the category Normal rate; unticked members become unassigned and retain
   their last synced hourly rate. The category is the **source of truth** for
   assigned staff: their hourly rate is derived and aggregates from the
   category, and editing the category Normal rate immediately syncs all
   assigned staff. On the Staff page assigned employees show their category and
   derived Normal rate with the hourly-rate field read-only/disabled and
   guidance to edit the category or unassign the employee; uncategorized staff
   keep the editable individual hourly-rate flow. `/api/profile` omits pay
   rate/category fields for all roles.
5. **Schedule cost and Payroll:** for assigned employees, Schedule cost uses the
   category day rate — Public holiday (configured holiday date) wins over
   Sunday, and Saturday uses the Normal rate (weekday/Saturday Normal); each
   shift uses `Math.round(durationMinutes × dayRateCents / 60)`, with draft +
   published assigned shifts included, open shifts excluded, location filter
   applied and employee search ignored. Payroll draft previews use the same
   category day rates (Public holiday > Sunday > Normal, Saturday = Normal):
   ordinary and overtime pay use the effective category day rate, while the
   global overtime threshold/multiplier applies on top of the category day rate
   for overtime; super/PAYG rules are unchanged. Draft pay runs recompute
   current category rates, while finalised payslips/runs freeze immutable
   snapshots. Uncategorized employees keep the existing individual
   hourly-rate behavior, including Saturday/Sunday/Public-holiday global
   multipliers. Category rate edits take effect on subsequent Schedule loads
   and Payroll draft previews (no effective-dated history).

### Phase 15 walkthrough (Default Week Template, Load/Copy week, one-click clone and publish-all safeguard)

1. **Default Week Template (migration 009):** migration
   `009_phase15_week_shift_templates.sql` creates `week_template_slots` with an
   `area_id` foreign key and index. Fresh `npm run db:reset` and fresh
   production bootstrap seed exactly six deterministic default template slots:
   **Manager/Supervisor** `09:00–17:00` with a 30-minute unpaid break
   Monday–Friday (Mon–Fri); **Retail**, **Reception and 7D Cinema**,
   **Guest Experience** and **7D** `09:00–17:00` with a 30-minute break
   Monday–Sunday (Mon–Sun); and **Birthday Party** `10:00–16:00` with no break
   Friday–Sunday (Fri–Sun). Existing baselines get the six defaults only when
   a baseline business row and matching baseline area name exist (duplicate
   guarded); fresh empty schema inserts zero rows and **custom areas** receive
   no seeded slots.
2. **Week template editor:** managers open **Week template** from the Schedule
   toolbar (`week-template-button`) or from the Manage shift areas panel
   (`manage-week-template-button`). The manager-only dialog lists each slot
   with area, time, break and active days, and supports add/edit/delete via
   the manager-only `/api/week-template` CRUD API (401 unauthenticated, 403
   for employees). Slots can target any live area including **custom area**
   rows, `HH:MM` start/end times, whole-minute unpaid break and at least one
   weekday checkbox; Cancel/Escape/backdrop close without writing and
   validation errors use `role="alert"`. Deleting an area also atomically
   deletes that area's template slots (with replacement slots preserved).
3. **Load default shifts:** the toolbar and the empty-week banner expose
   **Load default shifts** (manager-only `POST /api/schedule/load-defaults`).
   Clicking it immediately expands the template across the viewed Monday–Sunday
   week into unassigned `draft` shifts at the target location, skipping exact
   slot matches (same location/date/area/start/end/break) so repeated clicks
   are idempotent dedupe and never duplicate shifts. With **All locations**
   selected it targets the first/default active location (shown in the
   empty-week banner); it never creates for all locations and browsing or
   navigating weeks **never auto-creates** shifts. Employees never see these
   controls and receive 403 from the API.
4. **Copy previous week:** **Copy previous week** opens a dialog
   (`copy-week-dialog`) with **Slots only (Recommended)** (default) and
   **Include assigned staff** modes and the target week/location summary; no
   request is sent until Confirm and Cancel/Escape/backdrop do nothing. The
   manager-only `POST /api/schedule/copy-week` copies the previous week's
   shifts at that location into exact-slot-deduped draft shifts (preserving
   area, start/end, break and notes, no notifications). Slots only leaves
   every copy unassigned; Include assigned staff keeps an employee only when
   they exist and are active, have no approved leave on the target date and
   have no hard conflict with any existing shift or earlier copy — otherwise
   the copy stays unassigned and is reported with reason `inactive`, `leave`
   or `conflict`.
5. **One-click clone, empty-slot styling and draft quick delete:** manager
   Schedule cards expose direct **Copy** (`POST /api/shifts/{id}/clone`, not
   `/duplicate`) which immediately creates a **same-date** unassigned `draft`
   (`employeeId: null`) copying area/location/start/end/break/notes with no
   conflict prompt or notification; the manager schedule also returns
   `hasLinkedTimesheets` so drafts with linked timesheet entries cannot be
   deleted. Unassigned drafts render as lighter dashed empty slots with
   `data-empty-slot="true"` and an empty-slot badge while retaining Open text
   and data attributes. Draft cards with no linked timesheets show a direct
   **Delete** button (quick delete, one-click with no confirmation; errors
   show `role="alert"` and keep the card); published shifts and linked drafts
   have no quick Delete. Desktop cards keep compact no-wrap Copy/Assign/Edit/
   Delete action rows with tooltips/aria-labels; mobile day rows and week
   blocks keep >=40px targets without horizontal overflow. Card body/Edit
   opens the existing edit dialog and drag/drop still works.
6. **Publish all drafts safeguard:** **Publish all drafts** (`POST
   /api/shifts/publish-all`) accepts optional `mode`. When no unassigned drafts
   exist in scope it publishes immediately as before with `mode: "assigned"`.
   When unassigned drafts exist, the dialog shows exact assigned/unassigned
   counts and three options: **Publish assigned shifts only** (value
   `assigned`, the safe default and recommended option; omitted mode defaults
   safely to assigned), **Publish assigned shifts & delete unassigned drafts**
   (value `assigned_and_delete_unassigned`; returns 409 with zero changes if a
   deleted unassigned draft has a linked timesheet), and **Publish all
   (including unassigned as Open shifts)** (value `all`). Cancel/Escape/
   backdrop close without a request; success reloads with `role="status"` and
   errors use `role="alert"`. All updates, deletes and notifications run in
   one atomic batch; unassigned drafts only become Open shifts under explicit
   `all` mode. All Phase 15 schedule workflow APIs are manager-only (401
   unauthenticated, 403 for employees).

## Cloudflare Workers + D1 hosting (Phase 7)

Production hosting runs the same app on Cloudflare Workers (Workers Free) with
D1, Worker `digipark`, D1 binding `DB` (database `harbourline`) and a fresh
database with one private manager account. The local Next.js + `node:sqlite`
path stays default for development and tests and requires no Cloudflare
credentials.

See [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md) for the
complete provisioning, deployment, rollback, secret rotation and emergency
lockout runbook. Key commands:

```bash
npm run build:worker          # credential-free vinext Cloudflare Worker build
npm run db:migrate:local      # apply D1 migrations to local Worker state
npm run preview:worker        # local Worker preview on http://localhost:3109
npm run db:migrate:remote     # apply migrations to remote D1 (needs Cloudflare env)
npm run smoke:live            # post-deploy health/login smoke check (WORKER_URL)
npm run provision:staff -- --local   # local D1 provisioning dry-run (one-time)
npm run provision:staff -- --remote  # one-time remote D1 provisioning (Cloudflare env)
```

Production bootstrap is a one-time idempotent CLI using
`BOOTSTRAP_MANAGER_EMAIL` plus exactly one of `BOOTSTRAP_MANAGER_PASSWORD` or
`BOOTSTRAP_MANAGER_PASSWORD_HASH` (optional profile overrides
`BOOTSTRAP_MANAGER_FIRST_NAME`, `BOOTSTRAP_MANAGER_LAST_NAME`,
`BOOTSTRAP_MANAGER_PREFERRED_NAME`, `BOOTSTRAP_MANAGER_PHONE`):

```bash
npm run bootstrap:manager -- --local     # isolated local D1 state
npm run bootstrap:manager -- --remote    # remote D1 via Cloudflare credentials
```

Production never runs `db:reset` or demo seed and never contains `demo1234` or
demo accounts. The public unauthenticated health endpoint is `/api/health`
(returns exact `{ "status": "ok", "database": "ok" }` or safe `503` JSON).
D1 migration SQL lives in `migrations/001_phase1_foundation.sql` through
`migrations/009_phase15_week_shift_templates.sql` (including
`007_phase13_location.sql`, migration 008 and Phase 15's migration 009 which
adds `week_template_slots`); the portable async SQL layer is
in `src/lib/sql.ts`, `src/lib/node-sql.ts`, `src/lib/db.ts` and
`src/lib/db-worker.ts`. CI/CD lives in `.github/workflows/deploy.yml` (push to
`main` plus `workflow_dispatch`, auto-deploy only after Independent Verifier
PASS).

## Project structure

```text
src/app/                 App Router pages, route handlers, manifest, offline page
src/app/(app)/           Authenticated shell routes (/home, /schedule, /calendar,
                         /availability, /leave, /notifications, /timesheets,
                         /team, /payroll, /pay-categories, /profile, /staff,
                         /settings, /upcoming, /available, /shifts/[id],
                         /preferences)
docs/                    Deputy employee mobile UI/UX specification
                         (deputy-ui-ux-spec.md) and Cloudflare deployment runbook
                         (CLOUDFLARE_DEPLOYMENT.md)
migrations/              D1-compatible schema migrations 001..009 (Phase 14 adds
                         008_phase14_pay_categories.sql; Phase 15 adds
                         009_phase15_week_shift_templates.sql)
cloudflare.config.ts     Worker digipark, D1 binding DB (harbourline), assets
vite.config.ts           vinext + Cloudflare Vite build for the Worker
src/components/          Client/server components (AppShell with notification bell
                         and offline banner, OfflineGuard, ScheduleClient,
                         CalendarClient, AvailabilityClient, LeaveClient,
                         NotificationsClient, StaffClient, PayCategoriesClient,
                         WeekTemplateDialog, SettingsClient,
                         ProfileClient, ClockCard, EmployeeTimesheetsClient,
                         ManagerTimesheetsClient, TimesheetEditDialog,
                         PayrollManagerClient, PayrollEmployeeView,
                         PayslipDetailView, TeamClient, LoginForm, Modal)
src/lib/                 SQLite db/migrations/seed, password hashing, sessions,
                         guards, validation, API errors and data stores; Phase 2
                         rostering helpers/stores; Phase 3 pure timesheet
                         helpers (timesheets.ts), timesheet/clock store/types;
                         Phase 4 pure payroll engine (payroll.ts) and payroll
                         store (payroll-store.ts); Phase 5 pure team/dashboard/
                         offline helpers (team.ts, dashboard.ts, offline.ts)
                         with team-store/dashboard-store and client-offline;
                         Phase 12 schedule-cost.ts; Phase 13 pure schedule-hours.ts;
                         Phase 14 pay-categories-store.ts and category day rates
                         in payroll.ts/schedule-cost.ts; Phase 15
                         schedule-template.ts, week-template-defaults.ts and
                         week-template-store.ts
scripts/reset-db.ts      npm run db:reset entry point
scripts/                 Worker D1 migrate/bootstrap/preview/smoke scripts
.github/workflows/       deploy.yml GitHub Actions CI/CD pipeline
public/                  sw.js and PWA icons
tests/acceptance/        Node acceptance tests (AC-1, AC-34, etc.)
e2e/                     Playwright acceptance specs and support helpers
```

## Phase scope notes

Phase 5 is implemented on `factory/phase-5-team-offline-polish` additively over
the verified Phase 1–4 schema and seed: migration `005_phase5_team` adds
`news_posts`, `channels`, `conversations`, `conversation_participants`,
`messages` and `read_markers` with deterministic seeded welcome news, company
`Team` channel and Maya–Owen 1:1 DM. `/team` provides manager news CRUD and
all-user company channels/DMs with strict participant/active-user/RBAC checks
and persistent per-user read markers; `/api/dashboard` and `/home` provide
role-scoped manager/employee aggregations in business-timezone local dates with
integer minutes/cents. `public/sw.js` moved to `harbourline-shell-v2` with
network-first, per-user (`harbourline-user-<id>-v2`) read-only caching of
schedule/calendar/timesheet GETs only, offline banner and online-only write
blocking with no mutation queue. Existing Phase 4 payroll notes apply: all money
is integer AUD cents, durations/thresholds integer minutes, rates/multipliers
integer basis points; the pure engine in `src/lib/payroll.ts` allocates payable
time across local Sydney midnights (DST-aware), splits ordinary/overtime,
applies public-holiday/Saturday/Sunday/weekday priority, rounds half-up at the
cent, computes super on ordinary-time earnings only and estimates PAYG via
annualised seeded brackets plus 2% Medicare levy. Allowances add to gross and
taxable gross; deductions reduce net post-tax only. Finalised pay runs freeze
immutable payslips/lines/settings/totals snapshots and lock included
timesheets. Payroll calculations and PAYG/super figures are estimates only and
are not ATO-certified; STP/ATO lodgement and bank payments are out of scope.

Phase 6 is implemented on `factory/phase-6-deputy-uiux` over the merged Phase 5
baseline without schema changes: `src/app/globals.css` adds the scoped
`hl-app--employee` light/dark token system and Deputy component styles;
`AppShell` adds the employee mobile top bar, account drawer and pill bottom
nav; `PreferencesClient` persists theme/device-timezone/snow/lights locally;
`DeputyFestive` overlays snow/lights; `ClockCard` adds the hero readout and
`Start unscheduled shift` flow; `ScheduleClient` adds the mobile Day List,
expandable month calendar, Week Grid and shift links; new routes `/upcoming`,
`/available`, `/shifts/[id]` and `/preferences` plus employee-only
`POST /api/timesheets/self` and `DELETE /api/open-shifts/[id]/requests` back
the Upcoming/Available/Shift detail/New Timesheet flows; `DeputyAvailability`,
`DeputyLeave`, `TeamClient`, `EmployeeTimesheetsClient` and `ProfileClient`
provide the remaining handset sheets/cards; `MobileEmployeeSwitch` swaps the
employee mobile components without changing desktop or manager views. E2E
coverage lives in `e2e/29-deputy-ui-ux.spec.ts`.

Phase 12 is implemented on `factory/phase-12-schedule-areas-cost-dragdrop`
additively over the Phase 11 baseline: migration `006_phase12_schedule_areas`
aligns the six fixed default shift areas in place while preserving ids,
references and custom areas; `src/lib/schedule-cost.ts` is the pure integer
AUD-cent cost helper (`computeShiftCostCents`, `computeScheduleCosts`,
`formatAudCents`) consumed by manager-only `GET /api/schedule` costs;
`src/lib/store.ts` adds `listAreasWithUsage` and atomic replace-then-delete
area management; `ScheduleClient.tsx` adds the inline Manage shift areas panel,
daily/weekly cost UI, desktop active-employee drag-and-drop with overwrite
confirmation, prefilled empty-cell Add shift and accessible Assign fallback;
`SettingsClient.tsx` shares the usage rows and Delete area replacement dialog.
E2E coverage lives in `e2e/35-phase12-schedule.spec.ts`.

Phase 13 is implemented on `factory/phase-13-hours-counter-digipark-sydney`
additively over the Phase 12 baseline: `src/lib/schedule-hours.ts` is the pure
assigned-hours helper (`computeAssignedPaidMinutes`, `formatAssignedHours`)
consumed only by the desktop manager employee strip in `ScheduleClient.tsx`
(`data-testid="employee-hours"`, tabular numerals, no employee/mobile counter
and no new API fields); `src/lib/seed.ts` and `src/lib/bootstrap.ts` seed the
single `Digipark Sydney` baseline location while the business remains
`Kestrel Pavilion`; `src/lib/provision-staff.ts` requires `Digipark Sydney` for
all 24 manifest accounts; manager Settings -> Locations add/edit/delete
continues to use the existing `/api/locations` routes; and
`migrations/007_phase13_location.sql` consolidates legacy Kestrel Pavilion and
North Quay data into the single `Digipark Sydney` baseline. E2E coverage lives
in `e2e/36-phase13-hours-counter.spec.ts`.

Phase 14 is implemented on `factory/phase-14-pay-categories` additively over
the Phase 13 baseline: `migrations/008_phase14_pay_categories.sql` adds
`pay_categories` and nullable `employee_profiles.pay_category_id` plus index;
`src/lib/seed.ts` and `src/lib/bootstrap.ts` create the three default
categories while leaving every existing profile unassigned and rates
unchanged; `src/lib/pay-categories-store.ts` and manager-only
`/api/pay-categories` routes implement CRUD, atomic mass assignment and
replacement/unassign/last-category deletion; `PayCategoriesClient.tsx` and
`/pay-categories` provide the manager desktop/mobile UI and Staff UI shows
assigned category/derived read-only rates; `payroll.ts` and `schedule-cost.ts`
apply category day rates (Public holiday > Sunday > Normal, Saturday = Normal)
with uncategorized staff retaining existing behavior. Existing staff remain
unassigned with unchanged rates after migration 008. E2E coverage lives in
`e2e/37-phase14-pay-categories.spec.ts`.

All work in this repository is local-only until explicit Board approval; do not
push, open a PR or merge.
