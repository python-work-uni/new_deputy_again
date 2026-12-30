# Specification

## Destination

Build **harbourline**, a single-business workforce management web app and
installable mobile Progressive Web App modelled on Deputy, focused on
**Rostering, Timesheets and Payroll** for one Australian business (seeded demo
business **Kestrel Pavilion**) with a single baseline location
(**Digipark Sydney**, expandable by managers), staff logins, lightweight HR,
team messaging and a news feed. Managers plan and publish shifts, manage
staff, availability, leave, shift offers/swaps and open shifts, review and
approve timesheets, and run Australia payroll-ready calculations with payslips
and CSV exports. Employees use the same app on desktop or installable mobile
PWA to view schedules, clock in/out with breaks, manage availability/leave/
swaps, view and edit their pending timesheets, view payslips, read news and
message teammates.

The stopping point is a locally runnable, seeded, self-contained application
(SQLite persistence, no external accounts, API keys or services) whose
acceptance criteria **AC-1 through AC-35** pass through the local automated
gate (`npm run gate` and `npm run test:e2e`) or an explicit manual verification
procedure, plus a Cloudflare deployment path (**AC-36 through AC-39**,
Board-approved 2026-12-25): the same app builds and runs on Cloudflare Workers
(Next.js via vinext) with Cloudflare D1 persistence, a clean production
bootstrap with no demo accounts, and automated GitHub Actions deployment to
the `digipark` Worker on `*.workers.dev` after independent verification PASS.
A subsequent UI refinement (AC-40–AC-41, RYA-62, Board-clarified 2026-12-26)
simplifies the employee Home clock card on mobile and desktop while leaving
manager Home unchanged. A further UI parity phase (AC-42–AC-46, RYA-66,
Board-clarified 2026-12-26) applies the employee Deputy mobile design to
manager accounts on mobile across every manager route, retaining all manager
functionality and leaving desktop manager pages unchanged. A further onboarding
and account-security phase (AC-47–AC-50, RYA-78, Board-clarified 2026-12-27)
provisions the 24 named `@digipark.com.au` staff accounts in production D1
with the Board-selected roles/defaults, sets the normal Staff-creation default
password to `Demo1234`, supports blank last names for single-word names, and
adds self-service sign-in-email and password changes with in-app confirmation,
current-password verification and all-session sign-out. A manager schedule
enhancement (AC-51–AC-55, RYA-84, Board-clarified 2026-12-28) replaces the
default areas with six fixed shift areas, adds inline manager shift-area
add/delete with reassignment, shows manager-only daily and weekly base-rate
cost on the schedule, and adds a left-hand employee list with desktop
drag-and-drop assignment (overwrite confirmation plus an accessible non-drag
fallback everywhere). A follow-up schedule and baseline refinement (AC-56–AC-58,
RYA-95, Board-clarified 2026-12-28) adds a current-week assigned-hours counter
beside each active employee's name in the desktop drag-and-drop strip and
consolidates the seeded/production baseline to a single **Digipark Sydney**
location while retaining manager-managed location add/edit/delete. A further
pay-category phase (AC-59–AC-63, RYA-99, Board-clarified 2026-12-30) adds a
manager-only **Pay Categories** page for creating/editing categories with
Normal/Sunday/Public-holiday hourly rates, mass-assigning employees to one
category each, and using category rates in Staff, Schedule cost and Payroll
while preserving existing behavior for uncategorized staff. A schedule-workflow
phase (AC-64–AC-69, RYA-104) speeds up weekly roster building on the manager
Schedule page with a persisted, editable Default Week Template, explicit
one-click **Load default shifts** and **Copy previous week** actions, a
one-click Copy/Clone on every shift card that always creates an unassigned
draft, lighter/dashed empty-slot draft cards with direct draft delete and
compact responsive actions, and a publish-all safeguard that prevents
unassigned template drafts from being silently broadcast as public Open shifts.
This file is canonical for `ROADMAP.md` and `TASKS.md`.

## Acceptance criteria

1. **AC-1:** The app serves **one** business only (seeded **Kestrel Pavilion**)
   with one baseline location (`Digipark Sydney`, expandable by managers),
   seeded areas, one seeded manager account and at least
   six seeded employee accounts; there is no public signup, tenant creation or
   organisation switcher route/API; seed/reset is reproducible (`npm run
   db:reset` or documented equivalent) and documented demo credentials work.
2. **AC-2:** Unauthenticated visitors are redirected to `/login` for pages and
   receive `401` JSON for protected APIs/mutations; login with email and
   password creates a server-side session carried in an `HttpOnly`,
   `SameSite=Lax` cookie (`Secure` in production); passwords are stored only as
   salted hashes; logout revokes the session server-side; invalid credentials
   return a generic error without revealing whether the email exists.
3. **AC-3:** Role-based access control is enforced server-side on every page,
   API route and mutation: `manager` accounts can manage all staff, schedules,
   timesheets and payroll; `employee` accounts can read team published
   schedules, and only read/modify their own profile, availability, leave,
   offers/swaps, timesheets, payslips, notifications and conversations;
   attempts to access or mutate another employee's records or manager-only
   functionality return `403`/redirect without changing data.
4. **AC-4:** Manager staff management: list/search/filter employees, create
   and edit staff (legal first/last name, preferred name, email, phone,
   employment type full-time/part-time/casual, start date, primary location,
   area/role, hourly pay rate in AUD, annual and sick leave balances) and
   deactivate/reactivate accounts; deactivated users cannot log in and are
   excluded from new shift assignment, swaps and payroll; employees can edit
   their own preferred name/phone and change their password (current password
   required).
5. **AC-5:** Manager business settings: view/edit the single business's name,
   timezone (`Australia/Sydney`), currency (`AUD`), week start (Monday) and
   manage locations and areas (name, colour) with persistence; these values
   drive scheduling, display and payroll day classification; deleting a
   location/area in use is rejected or safely handled without orphan records.
6. **AC-6:** Desktop visual system and web shell implement
   `deputy_extract_taste/desktop`: Inter, white ground, plum-navy ink
   `#1e163c`, `#f9f9fb` panels, `#e0dfe5` hairlines, `#f3f2fb`/`#3d1cba`
   lavender/indigo controls, mint shift blocks `#d2f8d9` with semantic
   `#1f9d3a`/`#ba4993`/`#af1105` borders, 8px radius, 64px top bar with flat
   active tab, left rail, 7-day schedule grid, and the specified type scale;
   desktop navigation exposes the role-appropriate sections (Home, Schedule,
   Timesheets, Team, Payroll, Staff, Settings); no pure-black text, heavy card
   shadows, or pill primary CTAs.
7. **AC-7:** Mobile visual system and responsive app shell implement
   `deputy_extract_taste/mobile`: Roboto, lilac ground `#f3f2f7`, white 16px
   cards, plum ink `#1e163b`, royal violet `#3e1cb9` with `#ece3ff` selected
   tint, soft mint shift CTA `#d8eddc`/`#0c8527`, status pills (Approved
   `#31a46d` on `#f4faf6`, Pending `#d6aa41` on `#fffaea`), tinted category
   tiles, floating pill bottom navigation (Home/Team/Schedule/Timesheets,
   ~87% width, 52px tall), 38/44 clock display and touch-sized controls;
   handset layouts (~360–430px) have no horizontal overflow and expose every
   employee and manager task without a desktop-only dead end.
8. **AC-8:** The app is an installable PWA: `/manifest.webmanifest` (or
   equivalent manifest link) exposes name, short_name, start_url, `display:
   standalone`, theme/background colours and 192px, 512px and maskable icons;
   `/sw.js` is served at scope `/` and registered by the app; icons and
   manifest are reachable without authentication; production build serves
   them correctly.
9. **AC-9:** Manager Schedule shows a **Week by Area** grid for Mon–Sun with
   previous/next/today navigation, location switcher, employee search/filter,
   area bands with colour pills, shift blocks positioned by day and grouped by
   area, an Open shifts section, and a status legend (empty, published,
   unpublished/draft, open shifts, warnings, leave, unavailable); data
   persists across reload.
10. **AC-10:** Manager can create, edit, duplicate and delete shifts with
    employee (or unassigned/open), location, area, date, start time, end time,
    unpaid break minutes and notes; shifts save as draft or published; drafts
    are visible/edit-able only to managers and never to employees; manager can
    publish/unpublish one shift or all drafts in the viewed week; published
    shifts cannot be deleted once a linked timesheet entry exists.
11. **AC-11:** Shift save validates input (end after start, duration <= 24h,
    0 <= break < shift duration) and enforces conflicts: assigning an employee
    to a shift whose interval overlaps another non-deleted shift for that
    employee is rejected with a clear conflict error; assigning on a date
    covered by that employee's approved leave is rejected; assignment outside
    the employee's weekly availability or on a date-specific unavailable date
    saves with visible non-blocking warnings on the shift, legend counts, and
    an API warnings array.
12. **AC-12:** Employee schedule views: personal Calendar week grid (desktop)
    and mobile weekly schedule + day list show only published shifts for that
    employee with date, start–end time, area, location, break, duration and
    status (including swap/offer pending state); weekly shift count and total
    hours are shown; Home shows upcoming shifts; employees can also view the
    published team Week-by-Area schedule read-only; draft shifts are never
    exposed.
13. **AC-13:** Open shifts: manager can create an unassigned published open
    shift; employees see open shifts for their location(s) and can submit a
    request to work one; manager can assign any active employee directly or
    approve one requester; assigning fills the shift (now published assigned),
    marks other pending requests not selected, rejects assignment conflicts
    per AC-11, and creates notifications for affected employees.
14. **AC-14:** Availability: each employee can edit recurring weekly
    availability per weekday (available/unavailable, optional start/end time)
    and date-specific unavailable entries; changes persist, are visible to
    managers while scheduling and as unavailable markers on calendar/schedule,
    and feed the AC-11 soft warnings.
15. **AC-15:** Leave/time-off: employee can request Annual, Sick/Personal or
    Unpaid leave with start date, end date and reason, view own leave
    balances/history and cancel a pending request; manager can approve or
    decline (optional note); approval rejects overlapping requests and
    insufficient balance for Annual/Sick (deducting the requested days),
    decline/cancel does not deduct, approved leave appears on calendars/schedule
    and blocks shift assignment per AC-11, and cancelling approved leave
    restores the balance; each decision notifies the employee.
16. **AC-16:** Shift offers/coverage: an employee can offer their own
    published shift for coverage to the whole location or a named active
    coworker with an optional note, and withdraw a pending offer; eligible
    coworkers can accept the offer; manager approves or declines accepted
    offers; approval reassigns the shift after re-running AC-11 conflict checks
    (blocking with an error if conflicted); until approved the shift remains
    with the original employee; involved users are notified.
17. **AC-17:** Shift swaps: an employee can request a swap of one own published
    shift with one published shift of another active employee (same business,
    optional note); the target employee accepts or declines; manager reviews
    accepted swaps in a dialogs comparing both slots with an optional manager
    note and Approve/Decline buttons; approval atomically swaps both shift
    assignments after conflict validation (conflicts block approval); declines
    and withdrawals leave both shifts unchanged; involved users are notified.
18. **AC-18:** Schedule notifications and notification center: actions for
    shift publish/assignment/change/cancellation, open-shift request outcomes,
    leave decisions, and offer/swap decisions create per-user notifications;
    desktop bell with unread badge/popover and mobile notifications list show
    newest first with timestamps; opening marks read and unread count updates
    and persists; users never see another user's notifications.
19. **AC-19:** Clock in/out: an employee can clock in from mobile Home/desktop
    as either a scheduled shift (choosing today's published shift at their
    location) or an unscheduled shift (selecting location and area); only one
    active clock session is allowed at a time; clock-out stores server
    timestamps and creates a pending timesheet entry linked to the scheduled
    shift when applicable, with scheduled vs actual times and computed payable
    hours; clocking in/out requires network (no offline write).
20. **AC-20:** While clocked in the employee can start/end unpaid breaks
    (multiple breaks accumulate) and add notes; clock-out automatically closes
    any active break at clock-out time; payable hours = actual duration minus
    summed unpaid break minutes; active session shows elapsed time and break
    state; breaks cannot be edited to negative duration.
21. **AC-21:** Timesheet entries show scheduled start/end (when linked), actual
    start/end, unpaid break, payable hours, variance (actual payable hours
    minus scheduled payable hours) and late/early indicators; manager can add
    manual timesheet entries for missed shifts (employee, location, area,
    start/end, break, notes) with the same validation as clock-out.
22. **AC-22:** Manager timesheet review: manager can list all employees'
    timesheets by week/date, location, employee and status, view variance and
    notes, edit pending/rejected entries (start/end, break, notes), approve,
    reject with a reason, and bulk-approve selected pending entries; rejected
    entries can be edited and resubmitted/approved; manager can reopen an
    approved entry to pending only when it is not included in a finalised pay
    run; employees are notified of approve/reject decisions; approval metadata
    (who/when) and rejection reason persist.
23. **AC-23:** Employee timesheet view: employee sees own timesheets grouped
    by week with total payable hours and Pending/Approved/Rejected status pills
    on desktop and mobile; can edit start/end/break/notes on own pending or
    rejected entries and resubmit rejected entries to pending; cannot see or
    edit other employees' timesheets or edit approved entries; edits record
    editor/time audit fields.
24. **AC-24:** Payroll settings and money handling: all monetary values are
    stored as integer AUD cents and hours as integer minutes; manager can
    view/edit payroll settings — superannuation rate (default 12%), daily
    overtime threshold hours (default 8), overtime multiplier (default 1.5),
    day-type penalty multipliers (weekday 1.0, Saturday 1.25, Sunday 1.5,
    public holiday 2.5) — and manage the public holiday calendar (date, name,
    add/edit/remove) with seeded Australian (NSW) holidays; the PAYG estimator
    rules are seeded and displayed with a clear "estimate only" disclaimer.
25. **AC-25:** Pay calculation engine is a pure, unit-tested function using
    approved timesheet entries:
    - payable time is the entry duration minus unpaid break, allocated
      sequentially from local start time across local midnights into per-day
      segments;
    - each segment's day type is public holiday (configured date) > Saturday >
      Sunday > weekday, in `Australia/Sydney`;
    - daily ordinary minutes = min(segment minutes, threshold) and overtime
      minutes = remainder;
    - ordinary pay = rounded(ordinaryMinutes / 60 × hourlyRate × dayMultiplier),
      overtime pay = rounded(overtimeMinutes / 60 × hourlyRate × overtimeMultiplier
      × dayMultiplier), in cents;
    - golden-vector tests cover weekday, Saturday, Sunday, public holiday,
      weekday overtime, weekend overtime, overnight split and multiple entries.
26. **AC-26:** Payroll earnings and deductions: manager can add per-employee
    adjustment lines to a draft pay run (allowance adds to gross/taxable;
    deduction subtracts post-tax from net); superannuation = rounded(configured
    super rate × ordinary-time earnings excluding overtime and allowances);
    PAYG withholding estimate = annualise taxable gross by period days
    (taxableGross × 365 / periodDays), apply seeded resident tax brackets
    (2025–26: nil to $18,200; 16% over $18,200; $4,288 + 30% over $45,000;
    $31,288 + 37% over $135,000; $51,638 + 45% over $190,000) plus 2% Medicare
    levy, then de-annualise by periodDays / 365 and round to cents; net pay =
    taxable gross − PAYG estimate − deductions; payslip shows gross, super,
    PAYG estimate, deductions and net separately.
27. **AC-27:** Pay runs: manager creates a draft pay run for a date range
    (default current/selected Mon–Sun week); it previews all approved
    timesheet entries whose work date falls in range and not already included
    in another pay run, grouped per employee with ordinary/overtime/penalty
    lines, allowances/deductions, super, PAYG estimate, net and totals;
    manager can add adjustments and recalculate, and delete a draft;
    finalising atomically assigns a sequential run number, freezes immutable
    payslips/settings snapshot and marks included timesheets as included;
    finalised runs cannot be edited/deleted, re-running a period does not
    duplicate included timesheets, and pay history is visible to managers and
    the owning employee.
28. **AC-28:** Payslips and CSV: each included employee has a payslip view
    with pay period, hours, rate lines, allowances, deductions, gross, super,
    PAYG estimate and net; employees can view/download only their own
    payslips; managers can view all payslips and export a pay-run CSV with
    stable columns (employee, email, period start/end, ordinary hours,
    overtime hours, ordinary pay, overtime pay, allowances, deductions, gross,
    super, payg, net) using exact 2-decimal AUD values; payslip issuance
    creates an employee notification; export endpoints enforce auth/role.
29. **AC-29:** News feed: manager can create, edit and delete announcements
    (title, body; seeded welcome post); all signed-in users see the feed
    newest-first on the Team page (desktop) and mobile Team tab with author
    name and timestamp; edits/deletes reflect immediately; employees cannot
    create/edit/delete announcements.
30. **AC-30:** Team messaging: all active users can access a seeded company
    channel and direct 1:1 conversations; manager can create additional
    company channels; conversation list shows last message, time and unread
    counts with filter chips (All, Unread, Direct, Channels); opening a thread
    shows messages with author/avatar/timestamp and resets unread; sending
    persists and updates the list; users cannot read or send to conversations
    they are not participants of (DMs) or channels that do not exist;
    messaging works on desktop and mobile Team tab.
31. **AC-31:** Role-aware dashboard/overview: manager Home shows today's
    on-shift and scheduled counts, open shifts, pending approvals (leave,
    swaps/offers, timesheets), and current-week scheduled hours/labour cost
    (published shifts' payable hours × employee base rate) with quick links;
    employee Home shows current clock time, clock-in/out card, upcoming
    published shifts, weekly total and pending actions; values match the
    underlying data and update after actions.
32. **AC-32:** Offline PWA behaviour: service worker caches the app shell and
    authenticated schedule/timesheet GET responses on a network-first basis;
    when offline, the last cached schedule and timesheets render with a clear
    offline indicator, while all write actions (clock in/out, edits, approvals,
    sends) are unavailable or fail with a visible online-only message and do
    not mutate local state; caches are namespaced/cleared per user on logout
    so data from one user is not shown to another; online requests refresh
    cached data.
33. **AC-33:** Input validation, integrity and privacy: all mutations validate
    required fields, IDs, dates, times, numeric ranges and enum values
    server-side and return consistent `400`/`403`/`404`/`409` JSON (or form
    errors) without stack traces or secrets; invalid payloads cause no partial
    writes; multi-record operations (swap approval, pay-run finalisation,
    seed/reset) are transactional/atomic; SQL uses parameterised statements;
    errors never expose password hashes/session tokens; secrets are not
    committed.
34. **AC-34:** Local gate, tests and self-contained operation: the repository
    defines `npm run lint`, `npm run typecheck`, `npm test` (unit/integration),
    `npm run build`, `npm run gate` (lint + typecheck + test + build),
    `npm run test:e2e` (Playwright) and `npm run db:reset`; all pass on the
    phase HEAD; `AGENTS.md` documents these commands; the app runs with only
    Node/npm and a local SQLite file (no external API keys/accounts/services);
    `git diff --check` is clean and no `.env` secrets or generated DB files are
    committed.
35. **AC-35:** Accessibility and interaction quality: inputs have labels,
    controls are keyboard reachable with visible `:focus-visible` outlines,
    dialogs/popovers manage focus and close with Escape/backdrop, status is
    conveyed by text/icon as well as colour, `prefers-reduced-motion` disables
    non-essential transitions, and touch targets on mobile are at least 40px
    tall/wide for primary controls; automated checks (Playwright/keyboard
    tests and accessible-name assertions) cover the main login, schedule,
    clock, timesheet, payroll and messaging flows.
36. **AC-36:** Portable async data layer and D1 persistence: all server-side
    persistence goes through one async SQL interface (`prepare`/`bind`/
    `first`/`all`/`run` plus atomic `batch`); the Cloudflare Worker runtime
    uses the bound D1 database (`DB`) and imports/uses neither `node:sqlite`
    nor `node:fs` on the Worker path, while local Node dev/tests keep
    `DATABASE_PATH` + `npm run db:reset` via an equivalent `node:sqlite`
    adapter; schema migration SQL is D1-compatible and applied to a fresh D1
    gives all tables/indexes/constraints; multi-record operations (clock,
    swap/offer/leave approvals, pay-run finalisation, seed/bootstrap, etc.)
    remain atomic with no partial writes on validation/constraint failure; all
    existing AC-1..AC-35 behaviour, auth/RBAC and tests remain intact.
37. **AC-37:** Cloudflare Workers build and runtime: the repo defines a vinext
    Cloudflare build (`vite.config.ts` + `cloudflare.config.ts` or equivalent)
    targeting Worker name `digipark` with a D1 binding `DB` and no secrets in
    config; `npm run build:worker` (documented script) produces a deployable
    Workers build locally without Cloudflare credentials, and the built Worker
    serves the existing app routes, APIs and PWA assets (`/login`,
    `/manifest.webmanifest`, `/sw.js`, `/api/health`, authenticated flows)
    against local D1 in a local Worker preview, with local Next.js
    dev/build/gate scripts still working.
38. **AC-38:** Production data bootstrap and health: production never runs the
    demo seed (no `demo1234` or seeded demo staff in production); D1 is
    initialized only by applying migrations plus a one-time, idempotent
    bootstrap of one private manager account from secrets/env
    (`BOOTSTRAP_MANAGER_EMAIL` + `BOOTSTRAP_MANAGER_PASSWORD` or precomputed
    hash, never committed/printed; scrypt-hashed like local accounts) that
    refuses to create a second manager or run with missing inputs; an
    unauthenticated `/api/health` endpoint verifies D1 connectivity
    (`{ "status": "ok", "database": "ok" }`, `503` when unavailable) and
    exposes no secrets; docs explain how to bootstrap production.
39. **AC-39:** Automated CI/CD and deployment runbook: a GitHub Actions
    workflow builds/tests (`npm run gate`), applies D1 migrations, builds the
    vinext Worker and deploys `digipark` on pushes to `main` (plus manual
    `workflow_dispatch`) using GitHub Actions secrets
    `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` (never committed), failing
    closed if gate/migration/deploy fails; post-deploy smoke checks `/` or
    `/login` and `/api/health` on the workers.dev URL and the deployment fails
    visibly on non-200; deployment/rollback/secret-setup/bootstrap runbook is
    documented (including how the Board's auto-deploy-after-verifier-PASS
    policy maps to push-to-main and how to roll back to a previous deployment
    or commit), and automated tests validate the workflow/config/scripts and
    the local Worker smoke path while live deploy smoke verification is
    executed by the Factory Lead after Cloudflare provisioning.
40. **AC-40:** Employee Home clock card modes (scheduled, unscheduled and
    note-free), mobile and desktop:
    - The employee Home clock card removes the Scheduled shift / Unscheduled
      shift mode toggle, the `Today's shift` select, and all clock-notes UI:
      the pre-clock-in `Clock notes` field, the active-session `Clock notes`
      field and the `Save notes` button. Backend clock-notes storage and APIs
      (`PATCH /api/clock/notes`, optional notes on `POST /api/clock-in` and
      `POST /api/clock-out`, and timesheet entry notes) remain unchanged.
    - When an employee has no active clock session and at least one published
      assigned shift today (the `scheduledShifts` returned by `GET /api/clock`),
      the card displays only the earliest-starting shift (earliest `startTime`,
      tie-break lowest `id`) as a single line `{areaName}, {start} – {end}`
      using the existing 12-hour `formatTime12h` format (for example
      `7D, 11:00 am – 7:00 pm`) together with the existing `Clock in` button.
      It shows no `Start unscheduled shift` action, no "Starting in…"
      countdown, no chevron or ellipsis menu, and does not rename the button
      to `Start shift`. Clicking `Clock in` automatically clocks into that
      earliest shift without a notes payload.
    - When an employee has no active clock session and no published assigned
      shift today, the card displays the text `No scheduled shifts` above an
      enabled `Start unscheduled shift` button, with no Clock location/Clock
      area selects and no `Clock in` button visible until the button is
      activated. Activating `Start unscheduled shift` reveals a form with the
      `Clock location` and `Clock area` selects and the `Clock in` button;
      clocking in requires both selections and sends no notes payload.
    - In both modes and at both mobile (≤767px) and desktop (1280px) employee
      Home keeps accessible labels/names, ≥40px mobile touch targets for
      primary controls, no horizontal overflow, active-session elapsed, break
      and `Clock out` controls, and offline/network errors shown as a visible
      `role="alert"` with no queued write.
41. **AC-41:** Scope and regression for the employee Home clock-card change:
    the simplified note-free clock card (AC-40) applies to employee Home on
    both mobile and desktop viewports. Manager Home keeps the existing clock
    card unchanged on desktop viewports (Scheduled/Unscheduled mode radios,
    `Today's shift` select, pre-clock-in and active-session `Clock notes`
    fields with `Save notes`, and the existing `Start unscheduled shift`
    behavior). At mobile viewports, manager mobile Home adopts the same
    simplified Deputy clock card per AC-43 (Board decision 2026-12-26,
    `ANSWERS.md` Q-013), superseding the earlier manager-mobile clause.
    Existing API-level clock/timesheet behavior, clock-notes storage/API, RBAC,
    validation, offline write protection and all prior AC-1..AC-39 behaviour
    remain intact; existing E2E assertions that depended on the superseded
    employee toggle/dropdown/notes UI are updated to the AC-40 contract
    without weakening API coverage, and `npm run gate` plus
    `npm run test:e2e` pass.
42. **AC-42:** Manager mobile Deputy shell, navigation and preference parity
    (Board answers 2026-12-26, `ANSWERS.md` Q-013):
    - At mobile viewports (≤767px; verified at 390×844), manager accounts
      (`.hl-app--manager`) render the same Deputy mobile shell and design
      system as employees (`.hl-app--employee`): Deputy light canvas
      `#f4f2f8` (`rgb(244, 242, 248)`), dark-theme canvas `#140c2c`
      (`rgb(20, 12, 44)`), Roboto typography, Deputy tokens/cards/dividers/
      pills, and the Deputy top app bar (`data-testid="deputy-topbar"`) with
      route title (plus business-name subtitle on the Home/Team roots), back
      control on stacked routes, notifications link with unread badge,
      account avatar (`Account menu`) and route context actions (Schedule
      today/view-toggle/menu; Timesheets `+`; Team `+`; Profile save;
      Availability add). The legacy harbourline header/mobile menu is no
      longer rendered on manager mobile.
    - Manager mobile shows the floating pill bottom navigation
      (`navigation` accessible name `Mobile navigation`) with the same four
      tabs **Home, Team, Schedule, Timesheets** and the Deputy geometry/styles
      (fixed centered pill, 60–68px tall, radius ≥28px, active Tab accent),
      plus the Deputy account drawer (`data-testid="deputy-account-drawer"`)
      with profile header, business pill and Options that expose at least
      **Preferences, Payroll, Staff, Settings, Leave, Availability, Calendar**
      and **Log out** (and a Profile link header); each drawer link navigates
      to its route and closes the drawer. Employee drawer items are unchanged.
    - Manager mobile Preferences (`/preferences`) uses the Deputy mobile
      settings design (Theme / Time / Festive sections and the `Override
      theme`, `Dark theme`, device-timezone, `Snow`, `Lights` switches). The
      same preference storage (`harbourline.deputy.preferences.v1`) works for
      managers: enabling Override theme + Dark theme sets
      `data-dep-theme="dark"` on `.hl-app--manager` and renders the
      `rgb(20, 12, 44)` canvas, persisted across reload; Snow/Lights render
      the festive overlays on manager mobile Home.
    - Desktop manager shell/pages (≥768px; verified at 1280×800) keep the
      existing desktop design and navigation untouched.
43. **AC-43:** Manager mobile Home and simplified clock card:
    - At 390×844 manager Home renders in the Deputy mobile design
      (`data-testid="manager-dashboard"` retained, Deputy topbar title `Home`
      with business subtitle, festive overlay when enabled, Deputy card
      stack) and replaces manager mobile's legacy clock card with the same
      simplified, note-free Deputy clock card behavior as employees (AC-40):
      with a published assigned shift today it shows only the
      earliest-starting shift's `{areaName}, {start} – {end}` line
      (`data-testid="clock-scheduled-shift"`) and `Clock in` (auto-clocks into
      that shift; no mode radios, shift select or notes); with no shift today
      it shows `No scheduled shifts` above `Start unscheduled shift`, which
      reveals `Clock location`/`Clock area` selects and `Clock in`;
      active-session elapsed/break/`Clock out` controls remain; there are no
      `Clock notes` fields or `Save notes` button; offline/network errors show
      a visible `role="alert"` with no queued write. Manager desktop Home at
      1280×800 keeps the existing legacy manager clock card unchanged (mode
      radios, `Today's shift` select, `Clock notes`/`Save notes`, `Start
      unscheduled shift`).
    - Manager mobile Home keeps all manager dashboard content and actions
      restyled as Deputy cards/rows with accessible labels: today's counts
      (On shift now, Scheduled today, Open shifts), this week (Scheduled
      hours, Labour cost estimate, Published shifts), pending approvals
      (Leave, Offers, Swaps, Timesheets, Total), quick links to Schedule,
      Timesheets, Payroll, Leave and Team, the upcoming-shifts card with
      Shift shortcuts (All upcoming Shifts, Available Shifts, Timesheets), and
      Deputy link cards giving manager mobile access to Payroll/Pay, Leave/
      Availability, Staff, Settings and Tasks/Timesheets. Existing dashboard
      `data-testid` hooks remain present and values still match the dashboard
      API/data. Desktop manager Home content and layout remain unchanged.
44. **AC-44:** Manager mobile shared tabs — Schedule, Timesheets, Team and
    shift details:
    - **Schedule** at 390×844 for managers uses the Deputy mobile schedule
      (`data-testid="mobile-schedule"`): date stepper with month-calendar
      picker (`data-testid="deputy-month-calendar"`), area-banded day list of
      all employees' shifts, and week-grid view
      (`data-testid="deputy-week-grid"`) toggled from the topbar. All manager
      scheduling capabilities remain reachable in Deputy style: Add shift
      (create), edit/duplicate/delete shift, draft/publish and publish all
      drafts, open-shifts list with employee requests and assign/approve,
      shift validation and conflict/availability warnings, location filter
      and search. Manager shift rows expose an Edit/manage path (edit dialog
      or manager shift-details action); existing manager schedule test hooks
      and accessible names remain usable; no horizontal overflow and ≥40px
      touch targets.
    - **Timesheets** at 390×844 for managers renders the manager review
      workspace (all employees' entries with status pills, filters/week
      navigation, approve, bulk approve, reject with reason, edit dialog, add
      manual entry, reopen) as Deputy mobile cards/dialogs; the topbar `+`
      opens the add manual-entry dialog; existing accessible names/testids
      remain; dialogs fit 390px; ≥40px touch targets and no overflow.
    - **Team** at 390×844 for managers renders the Deputy team hub (news feed
      cards with author/timestamp and manager edit/delete; new-announcement
      action via topbar `+`/FAB; message filter chips, conversation list,
      thread overlay with back, send message and new direct message) in
      Deputy style, preserving manager authoring and messaging. Employee team
      behavior is unchanged.
    - **Shift details** `/shifts/[id]` at 390×844 is Deputy-styled for
      managers (stacked detail rows: employee/open identity, date/time/
      duration, location, area, unpaid break, notes) with a back control to
      Schedule and a manager-only Edit action (opening the existing shift edit
      dialog/route) instead of employee-only Request/Can't work actions;
      draft shifts remain manager-only. Desktop manager Schedule/Timesheets/
      Team/Shift details stay on the existing desktop design and behavior.
45. **AC-45:** Remaining manager mobile routes in Deputy style at 390×844,
    preserving all existing manager functionality, accessible names/testids
    and RBAC with no legacy harbourline mobile header and no unstyled
    default controls:
    - `/payroll` — manager payroll workspace: pay rules/settings and public
      holidays, pay-run list and draft/detail view, add adjustment,
      recalculate, finalise, CSV export and view payslip, with Deputy
      cards/pills/buttons/dialogs that fit 390px and ≥40px touch targets.
    - `/payroll/payslips/[id]` — Deputy-styled payslip detail for managers
      viewing any employee payslip (print layout unchanged).
    - `/staff` — Deputy-styled staff directory (search/filter, add/edit
      staff, deactivate/reactivate, pay-rate conversions) usable at 390px.
    - `/settings` — Deputy-styled business settings, locations and areas
      management at 390px.
    - `/leave` — manager leave review (all employee requests with status
      pills, approve and reject-with-note actions) in Deputy style; the
      employee self-service leave request sheet remains employee-only.
    - `/availability` — manager's own weekly availability and date-specific
      unavailability in Deputy style.
    - `/calendar` — manager personal week calendar in Deputy style.
    - `/notifications` — Deputy-styled notifications list that marks items
      read on open.
    - `/profile` — Deputy-styled edit profile (preferred name/phone/password)
      with topbar save and styled confirmation dialog.
    - `/upcoming` and `/available` — Deputy-styled subpages for managers.
    - Every route has a visible Deputy topbar title and back navigation, no
      horizontal overflow at 390px, ≥40px primary touch targets, keyboard-
      accessible labelled controls, and clear error/status messaging. Route
      access rules are unchanged (e.g. staff/settings remain manager-only;
      employee-only routes stay blocked for employees as before).
46. **AC-46:** Manager mobile UI/UX scope, regression and release:
    - Desktop manager pages (≥768px; tested at 1280×800) are unchanged in
      navigation, layout, data and behavior; desktop manager E2E coverage
      passes without weakening.
    - Employee mobile and desktop behavior remains intact: all AC-1..AC-41
      behavior and tests pass, including the employee Deputy UI tests
      (RYA-51/Phase 6) and employee Home clock card (AC-40). For manager
      mobile, the Deputy mobile design in AC-42..AC-45 supersedes the legacy
      mobile tokens/shell in AC-7 and the manager-mobile "legacy clock card
      unchanged" clause in AC-41; existing E2E assertions that depended on the
      superseded manager-mobile legacy shell/clock card (e.g. manager-mobile
      assertions in `e2e/06-mobile-shell.spec.ts` and the mobile case in
      `e2e/31-phase8-home-clock-card.spec.ts`) are updated to the new
      contract without weakening coverage, while the desktop manager legacy
      clock card case stays.
    - No server/API/schema/seed/RBAC changes are required; backend clock-notes
      storage/API and timesheet notes remain unchanged; no manager capability
      is removed or hidden behind a desktop-only dead end at 390px.
    - New Phase 9/10 Playwright coverage exercises manager mobile shell/nav/
      preferences, Home + clock card, Schedule/Timesheets/Team/shift details,
      Payroll, Staff, Settings, Leave, Availability, Calendar, Notifications,
      Profile and payslip at 390×844 plus desktop regression;
      `npm run db:reset`, `npm run gate`, `npm run test:e2e` and
      `git diff --check` pass; after Independent Verifier PASS the verified
      phase HEAD is merged/pushed to `main` and deployed through the approved
      GitHub Actions pipeline (`digipark` Worker + D1).

47. **AC-47:** Self-service sign-in email and password changes with confirmation
    and global sign-out (Board answers 2026-12-27, `ANSWERS.md` Q-014):
    - **UI:** `/profile` for both employee and manager accounts on desktop and
      mobile exposes easy-to-find, labelled **Change password** and **Change
      sign-in email** sections. The email form edits only the local part before
      a fixed visible `@digipark.com.au` suffix (the domain cannot be changed in
      the UI). Controls meet existing accessibility/touch-target/no-overflow
      conventions (≥40px mobile controls, visible labels, keyboard usable at
      390×844 and desktop 1280×800).
    - **Confirmation:** Both password and email changes require the user's
      current password and an explicit in-app confirmation dialog
      (`role="dialog"`, accessible name identifying the change password or
      change email action, Cancel and Confirm actions) before applying.
      Cancelling leaves credentials and sessions unchanged and sends no
      mutation; confirming sends the request. No email-verification link or
      email delivery is added.
    - **Password API (`POST /api/profile/password`):** authenticated
      own-account only; verifies `currentPassword` against the stored scrypt
      hash (wrong/missing rejected with 400/401/403 without change); requires
      `newPassword` of at least 8 characters; accepts only known fields
      (unknown fields rejected 400); stores only a new salted scrypt hash; no
      response or error exposes hashes, tokens or plaintext passwords.
    - **Email API (`POST /api/profile/email`):** authenticated own-account
      only; accepts only `{ currentPassword, email }`; verifies current
      password server-side; requires a valid email whose domain is exactly
      `@digipark.com.au` (case-insensitive suffix; missing/malformed/other
      domains rejected 400 with no write); trims and stores the address in
      lowercase; enforces case-insensitive uniqueness across all users
      (duplicate rejected 409 with no write); unchanged address or invalid
      payload rejected 400 with no write; employees and managers can change
      only their own email.
    - **Sign-out:** On any successful email or password change, in one atomic
      database batch update the credential and revoke every active session for
      that user on all devices; clear the `harbourline_session` cookie in the
      response (`Max-Age=0`/expired with existing attributes) and return
      success. The browser redirects to `/login`; all previously issued
      session cookies/tokens (current browser and other devices) return
      401/redirect; the old password (password change) or old email (email
      change) fails login while the new password/new email succeeds; the user
      must sign in again. Preferred name/phone profile edits remain non-auth
      changes and do not revoke sessions.
    - **Regression:** unauthenticated requests return 401; role/active status
      and RBAC are unchanged; existing profile name/phone flows and account
      menu/navigation remain intact.
48. **AC-48:** Staff password default and single-word/blank last-name handling
    (Board answers 2026-12-27, `ANSWERS.md` Q-014):
    - Normal Staff creation (`POST /api/staff` and the Add staff UI) sets every
      newly created account's initial password to exactly `Demo1234`
      (capital D), stored only as a per-user salted scrypt hash; the new
      account can sign in with `Demo1234`, and no response or log exposes the
      plaintext or hash. Local seeded demo accounts keep their documented
      lowercase `demo1234` seed password unchanged; production bootstrap
      password behavior remains env-driven and unchanged.
    - Staff creation/update APIs accept a blank or omitted `lastName` as `""`
      (single-word names) while still requiring a non-empty `firstName`; PATCH
      without `lastName` leaves it unchanged; existing validation for invalid
      or negative fields, duplicate emails and RBAC stays intact. Existing
      assertions that a blank last name must return 400 are superseded and
      updated to the new contract.
    - All person-name displays trim whitespace so single-word accounts appear
      cleanly with no trailing or leading space (e.g. `Elle`, `DigiPark`,
      `RYAN`) in `/profile` "Your details", Staff directory (desktop table and
      mobile cards/search/edit/deactivate prompt), and shared schedule,
      timesheet, team and notification displays; APIs return `lastName` as
      `""`; editing a single-word staff member in `/staff` and saving without
      a last name succeeds.
    - Existing seed/staff flows remain green after updating tests that relied
      on the superseded lowercase default for newly created staff or required
      non-blank last names.
49. **AC-49:** Production Cloudflare D1 24-account provisioning (Board answers
    2026-12-27, `ANSWERS.md` Q-014):
    - Deterministic one-time provisioning module/CLI (for example
      `src/lib/provision-staff.ts` + `scripts/provision-staff.ts`, npm script
      `provision:staff -- --local|--remote`) encodes the Board-approved
      24-account manifest from RYA-78 and applies it atomically through the
      existing async SQL layer (local adapter for tests, remote D1 adapter for
      production; requires explicit `--local` or `--remote`; remote fails
      closed without `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; never
      runs the demo seed; never prints plaintext passwords, scrypt hashes,
      tokens or Cloudflare credentials; never commits credentials or account
      IDs).
    - Exact target state after provisioning (24 users total: 5 managers, 19
      employees, all active, no other/demo users):
      - Existing `manager01@digipark.com.au` row is repurposed as **DigiPark**
        (Group admin → Manager): email `digipark@digipark.com.au`, first name
        `DigiPark`, blank last name, preferred name `DigiPark`, role
        `manager`, active, password `Demo1234`, existing employment fields
        preserved (full-time, Digipark Sydney, Manager/Supervisor, 0 cents/hr, 20
        annual / 10 sick leave, start `2026-12-25`), old sessions revoked.
      - Existing `ryan@digipark.com.au` row is retained as **RYAN** (Employee →
        Employee): email and profile preserved (first `Ryan`, last `Liang`,
        preferred `Ryan`, casual, Reception, 3305 cents/hr, 0/0 leave, start
        `2026-12-21`), active, password `Demo1234`, old sessions revoked.
      - Remaining 22 accounts created with lowercase first-name emails under
        `@digipark.com.au`, names split first word = first name / remaining
        words = last name (blank last name for single-word names), preferred
        name = first word (or the single name), all active, password
        `Demo1234` as distinct salted scrypt hashes, and safe-placeholder
        profiles. The four new managers **Elizabeth Petrova** (`elizabeth@`),
        **Jing** (`jing@`), **Mark** (`mark@`) and **Vincent** (`vincent@`)
        are `manager`, full-time, Digipark Sydney, Manager/Supervisor, 0 cents/hr, 20
        annual / 10 sick leave, start `2026-12-27`. The 18 new employees
        **Aneeza Jhulia Sanchez Gutierrez** (`aneeza@`), **Ashley Nie**
        (`ashley@`), **Charleigh Brennan** (`charleigh@`), **Ching Yan Wong**
        (`ching@`), **Daniel Jessup** (`daniel@`), **Elle** (`elle@`),
        **Gevin Chithiraanjan** (`gevin@`), **Jessica Near** (`jessica@`),
        **Kashan Ali** (`kashan@`), **Khushi Bhandari** (`khushi@`),
        **Nina Ng** (`nina@`), **Nycie Gracia Dushime** (`nycie@`),
        **Pau Matabang** (`pau@`), **Qingru Xu** (`qingru@`), **Raksha**
        (`raksha@`), **Rianna Pereira** (`rianna@`), **Suhaina** (`suhaina@`)
        and **Zyra** (`zyra@`) are `employee`, casual, Digipark Sydney,
        Reception and 7D Cinema, 0 cents/hr, 0 annual / 0 sick leave, start
        `2026-12-27`.
      - The Board-confirmed list is complete: no `Archived` rows and no extra
        accounts.
    - Preflight validates the baseline business/locations/areas (`Kestrel
      Pavilion` business; `Digipark Sydney` location; the six Phase 12 areas)
      and expected existing rows; performs all writes and session revocations in
      one atomic batch that rolls back completely on any validation or
      constraint failure; and refuses a second run or conflicting pre-existing
      target email without modifying any row (never resets later changed
      passwords or emails). Local acceptance tests cover manifest exactness, a
      simulated production baseline, atomicity/rollback, second-run refusal,
      secret-free output and remote credential requirements.
    - After Independent Verifier PASS and approved deploy, the Factory Lead runs
      remote provisioning against D1 `harbourline` and records read-only
      verification: exactly 24 accounts with the roles, names, profiles and
      active state above; old `manager01@digipark.com.au` email gone; old
      sessions revoked/invalid; live sign-in with `Demo1234` succeeds for
      manager `digipark@digipark.com.au` and an employee (for example
      `elle@digipark.com.au`); live health, login and PWA smoke checks pass.
50. **AC-50:** Regression, documentation and release for RYA-78:
    - Documentation is updated consistently: `SPEC.md` (AC-47–AC-50),
      `ROADMAP.md` Phase 11, `TASKS.md` plan/evidence, `ANSWERS.md` Q-014,
      `MAP.md`; `README.md` covering self-service email/password changes with
      confirmation and sign-out, the fixed `@digipark.com.au` domain, blank
      last names, the new `Demo1234` Staff-creation default and unchanged
      lowercase `demo1234` seed; `docs/CLOUDFLARE_DEPLOYMENT.md` covering the
      one-time `provision:staff -- --remote` runbook, atomic/refusal/secret
      handling, remote env requirements and the Board-approved exception
      (production still never runs the demo seed or contains lowercase
      `demo1234` demo accounts, while the 24 named staff accounts are
      provisioned with Board-chosen `Demo1234` and new Staff accounts default
      to `Demo1234`); `AGENTS.md`/commands as appropriate. No tokens, account
      IDs or password hashes are committed.
    - Existing tests are updated to the superseded contract without weakening:
      password-change tests that expected the old session to remain signed in
      or a status message without leaving `/profile` are updated to expect
      confirmation, redirect to `/login`, cleared cookie and all sessions
      revoked (`e2e/03-staff.spec.ts`,
      `e2e/33-phase10-manager-mobile-admin.spec.ts` AC-45 profile case and
      related helpers); tests that log in as newly created staff using
      lowercase `demo1234` are updated to `Demo1234` (for example
      `e2e/25-team-messaging.spec.ts`); blank-last-name assertions are updated
      (`e2e/03-staff.spec.ts` etc.); docs-policy assertions in
      `tests/acceptance/ac-38-bootstrap-health.test.mjs` and
      `tests/acceptance/ac-39-cicd.test.mjs` are updated for the Board
      exception while preserving no-seed / no-lowercase-`demo1234`-demo
      production assertions; new acceptance/E2E coverage covers AC-47–AC-49.
    - `npm run db:reset`, `npm run lint`, `npm run typecheck`, `npm test`,
      `npm run build`, `npm run gate`, `npm run test:e2e`,
      `npm run build:worker` and `git diff --check` pass at the exact phase
      HEAD; no tests are skipped or weakened; Independent Verifier PASS and
      PR-readiness PASS; after Board-approved merge/push to `main` the GitHub
      Actions deploy run is green (gate → remote D1 migrations → Worker
      build/deploy `digipark` → `smoke:live`), remote provisioning is executed
      and verified, and live production health/login/PWA plus representative
      new-account sign-in checks pass.
51. **AC-51:** Fixed default shift areas and area migration (Board answers
    2026-12-28, `ANSWERS.md` Q-015):
    - Fresh local seed/reset (`npm run db:reset`) seeds exactly six default
      shift areas, in this order and with these colours:
      1. `Manager/Supervisor` (`#40406d`)
      2. `Retail` (`#ba4993`)
      3. `Birthday Party` (`#d97706`)
      4. `Reception and 7D Cinema` (`#108f6e`)
      5. `Guest Experience` (`#1f77bc`)
      6. `7D` (`#7c3aed`)
      The duplicate `Retail` in the request is dropped; the legacy defaults
      `Floor Lead`, `Guest Desk`, `Reception` and `Kitchen` no longer exist as
      seeded areas.
    - Seeded staff profile areas are remapped deterministically:
      `Floor Lead` → `Manager/Supervisor` (Maya Lin, Owen Patel, Elizabeth
      Petrova), `Guest Desk` → `Guest Experience` (Tessa Brooks, Liam Novak,
      Sora Chen), `Reception` → `Reception and 7D Cinema` (Nadia Reyes),
      `Kitchen` → `Retail` (Rianna Pereira, Vincent Chen). Emails, roles,
      pay rates and leave balances are unchanged.
    - D1-compatible migration `migrations/006_phase12_schedule_areas.sql`
      upgrades an existing database that contains the four legacy baseline
      areas by renaming them in place (preserving ids, colours mapped as
      above, and all staff/shift/clock/timesheet references) and inserting
      `Birthday Party` and `7D` when missing; custom areas are preserved and
      the migration is safe when legacy rows are already absent. On a fresh
      empty database the migration inserts no area rows (the seed or
      production bootstrap creates the six); fresh production bootstrap
      (`src/lib/bootstrap.ts`) creates the business, one location
      (`Digipark Sydney`), six areas and private manager whose profile area is
      `Manager/Supervisor`.
      The one-time `provision:staff` manifest/preflight/tests are aligned to
      the new baseline names (managers `Manager/Supervisor`, employees
      `Reception and 7D Cinema`) while keeping the exact 24 emails/roles,
      refusal/second-run safety and secret-free output.
    - Manager Schedule bands (desktop and mobile), ShiftDialog area select,
      Staff form/filter, clock area select and Settings → Areas list the six
      defaults in seed order with custom areas appended by id. Existing
      tests and docs that assert the four legacy names are updated to the six
      names without weakening coverage.
52. **AC-52:** Manager shift-area management (add and delete with
    reassignment; Board answers 2026-12-28, `ANSWERS.md` Q-015):
    - The manager Schedule page (desktop and mobile) exposes a clear
      "Manage shift areas" control listing all current areas with usage
      information and allowing a manager to add a new area (trimmed non-empty
      name up to 120 characters and valid `#RRGGBB` colour) and delete an
      area. Adding saves through `POST /api/areas`, appears immediately as a
      schedule band and ShiftDialog option, and persists in Settings → Areas;
      duplicate names (case-insensitive) are rejected with a 409 and no
      write; invalid input returns 400 in the consistent `{ error }` shape.
      Area mutation/listing follow existing RBAC (unauthenticated 401,
      employee 403 for mutations).
    - `GET /api/areas` for managers includes usage counts for each area
      (`staffCount`, `shiftCount`, `clockSessionCount`, `timesheetEntryCount`
      — the four tables that reference `areas`); employee responses remain
      the existing `{ id, name, colour }` shape.
    - Deleting an unused area asks for confirmation in the UI, then
      `DELETE /api/areas/{id}` succeeds, removes the area and refreshes
      Schedule/Settings.
    - Deleting an in-use area (`employee_profiles`, `shifts`, `clock_sessions`
      or `timesheet_entries` references): without a replacement,
      `DELETE /api/areas/{id}` returns 409 and changes no rows. With
      `?replacementAreaId=<id>` naming a different existing area, all
      references in those four tables move to the replacement and the area is
      deleted in one atomic database batch (no partial move, no orphan);
      success returns JSON and moved counts. Missing, non-integer, same,
      nonexistent replacements or deleting the sole remaining area are
      rejected (400/404/409) with zero data changes. The Schedule and
      Settings delete dialogs show usage counts, require choosing one of the
      remaining areas when in use, confirm the move+delete, expose
      `role="alert"` errors, and make no request on Cancel/Escape. Existing
      area colour/name editing remains available. After a move the Schedule
      reloads so moved shifts render under the replacement area band.
53. **AC-53:** Manager-only daily and weekly schedule cost (Board answers
    2026-12-28, `ANSWERS.md` Q-015):
    - Formula: for each assigned shift, paid duration is the existing
      `durationMinutes` (`end − start − unpaidBreak`, cross-midnight
      supported) and `costCents = Math.round(durationMinutes *
      employeeHourlyRateCents / 60)` using the employee's current hourly rate
      from `employee_profiles`; per-shift cents are rounded half-up to an
      integer. Daily cost for each date is the sum of `costCents` of that
      date's assigned shifts; weekly cost is the sum of the seven daily
      totals (so daily totals sum to the weekly total). Draft and published
      assigned shifts count; open/unassigned shifts (`employeeId === null`)
      count as zero/excluded. The active location filter scopes both totals
      (All locations = all locations); the employee search text does not
      change totals. Amounts are integer AUD cents formatted as `$1,234.50`
      (two decimals, thousands separators, `$0.00` when zero).
    - `GET /api/schedule` for managers includes
      `costs: { currency: "AUD", dailyCents: { [YYYY-MM-DD]: integer },
      weeklyCents: integer }` for all seven dates of the requested week
      (0 for dates without cost); employee responses omit `costs` and expose
      no cost or hourly-rate fields; unauthenticated requests remain 401.
      Reassignment/edit/delete/publish/add/location/week changes update the
      totals (including when an employee's current rate differs).
    - Manager desktop Schedule shows each day column's daily cost in its
      header (`data-testid="day-cost"`, `data-date`, `data-cents`, visible
      formatted AUD) and a visible weekly total in the toolbar/summary
      (`data-testid="weekly-cost"`, `data-cents`). Manager mobile (both day
      and week views) shows the selected day's daily cost
      (`data-testid="mobile-daily-cost"`, `data-date`, `data-cents`) and the
      weekly total (`weekly-cost`), with no horizontal overflow at 390px.
      Employees never see cost UI or cost attributes, and no cost is shown on
      non-manager routes. Existing schedule toolbar/legend/navigation
      behaviour and test IDs remain intact.
54. **AC-54:** Manager employee list, drag-and-drop assignment with overwrite
    confirmation, and accessible non-drag fallback (Board answers 2026-12-28,
    `ANSWERS.md` Q-015):
    - Desktop manager Schedule (≥768px) shows a left-hand employee list
      adjacent to the week grid containing all active staff (employee and
      manager accounts; inactive staff excluded). Each item exposes the
      employee's trimmed name, `draggable="true"`, `data-testid=
      "employee-list-item"` and `data-employee-id`; existing toolbar (location,
      search, Add shift, Publish all drafts), legend, week navigation, day
      columns, area bands and shift blocks remain present and functional
      with no horizontal overflow at 1280px.
    - Dropping a dragged employee onto an existing **unassigned** shift
      (draft or published with `employeeId === null`) assigns that employee
      immediately without a confirmation dialog; published open shifts use
      the existing open-shift assignment semantics (pending requests resolved,
      notifications sent, shift stays published) and draft shifts stay draft.
      The shift block updates to the employee's name and the cost total
      refreshes; assignment failures (inactive, conflict, 409/400) show a
      visible `role="alert"` error and leave the shift unchanged.
    - Dropping a dragged employee onto an already **filled** shift with a
      different employee opens a confirmation dialog before any API call,
      naming the current employee, incoming employee, and shift date/time/
      area. Cancel or Escape closes it with zero mutation. Confirm replaces
      the employee via `PATCH /api/shifts/{id}` preserving the shift's other
      fields and status, updates notifications using existing shift-update
      semantics, refreshes the block and cost, and respects conflict/inactive
      validation (error in `role="alert"`, original employee retained).
      Dropping the employee already assigned to the shift is a no-op (no
      dialog, no request).
    - Dropping a dragged employee onto an **empty day/area grid cell** (no
      shift exists) opens the Add shift dialog prefilled with that employee,
      date and area (location = currently selected location, or the default
      first location when All locations is selected); no shift is created
      until Save shift. Cancel/Escape makes no mutation. Empty grid cells and
      shift blocks are valid desktop drop targets with visible drag-over
      indication; dropping elsewhere does nothing.
    - Accessible non-drag fallback exists on desktop and manager mobile
      (day and week views): every shift (unassigned or filled) exposes a
      keyboard/touch-reachable Assign control (≥40px touch target on mobile,
      visible focus, accessible name) that opens an employee chooser with the
      same semantics — unassigned assigns immediately, filled requires the
      same overwrite confirmation, same-employee is a no-op, Escape closes,
      errors use `role="alert"`, and focus is managed. Existing Edit/ShiftDialog
      flows remain; empty cells can still be assigned via the Add shift
      dialog employee select. Existing manager mobile schedule visuals/tests
      remain green after updating area names, with no horizontal overflow at
      390px.
55. **AC-55:** Regression, documentation and release for RYA-84:
    - Documentation is updated consistently: `SPEC.md` (AC-51–AC-55),
      `ROADMAP.md` Phase 12, `TASKS.md` plan/evidence, `ANSWERS.md` Q-015,
      `MAP.md`; `README.md` covers the six shift areas, inline add/delete
      with reassignment, the cost formula and display, employee drag-and-drop
      plus accessible fallback, and the migration note; `docs/CLOUDFLARE_DEPLOYMENT.md`
      covers migration 006 (in-place rename of legacy baseline areas plus
      addition of Birthday Party and 7D, preserving ids/references/custom
      areas, safe on fresh DB) and updated bootstrap/provisioning baseline
      names with no new credentials; `AGENTS.md`/layout notes updated as
      needed. No secrets/credentials committed.
    - Existing tests/support fixtures are updated for the six new default
      area names without weakening coverage (`tests/acceptance/ac-01-seed.test.mjs`,
      `ac-38-bootstrap-health.test.mjs`, `ac-49-provision-staff.test.mjs`,
      `e2e/support/env.ts`, and all E2E specs/fixtures referencing legacy
      names). New Node acceptance tests cover seed exactness, migration 006
      on legacy and fresh databases (all four referencing tables, custom
      areas, idempotent starts), area CRUD/usage/delete-with-reassignment
      atomic rollback and RBAC, cost formula/rounding/draft/open/location/
      employee privacy; a new Playwright spec (for example
      `e2e/35-phase12-schedule.spec.ts`) covers AC-51–AC-54 on desktop
      (1280px) and manager mobile (390px): six bands, inline area add/delete
      + move, daily/weekly cost values and updates, left employee list,
      drag-and-drop onto open/filled/empty targets with confirm/cancel/same,
      accessible assign fallback, error paths, reload persistence and no
      horizontal overflow. No `.skip`/`.only`; no assertions weakened.
    - At the exact phase HEAD: `npm run db:reset`, `npm run lint`,
      `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
      `npm run test:e2e`, `npm run build:worker`, `git diff --check` and
      `git status --short` pass; Independent Verifier PASS and
      assessment-only PR-readiness PASS; at most 3 verify ⇄ fix rounds.
      Release (merge/push verified HEAD to `main`, approved CI deploy applying
      migration 006 to D1, live smoke/login/schedule check and read-only D1
      verification that the six areas exist with intact staff/shift/timesheet
      references) occurs only after Independent Verifier PASS and explicit
      Board release approval per the current policy.

56. **AC-56:** Manager desktop employee-strip assigned-hours counter (Board
    answers 2026-12-28, `ANSWERS.md` Q-016):
    - The desktop manager Schedule (≥768px) left-hand drag-and-drop employee
      strip shows, right next to each active employee's name on the same row,
      a visible assigned-hours counter formatted to exactly two decimal places
      with an `hrs` suffix: no assigned hours displays `0.00 hrs`, one hour
      displays `1.00 hrs`, 7h30m displays `7.50 hrs`, and 7h40m displays
      `7.67 hrs`. Every active staff item in the strip shows the counter
      (including those with zero hours); inactive staff remain absent. The
      counter is rendered inside the existing `employee-list-item` with a
      stable selector (acceptance contract pins `data-testid=
      "employee-hours"`, and may include a numeric `data-hours` attribute), no
      horizontal overflow at 1280px, and existing strip drag-and-drop/name/
      `data-employee-id` behavior is preserved. Employees and manager mobile
      pickers do not show the counter (Board selected desktop strip only).
    - Counting rules: count only shifts assigned to an employee
      (`employeeId !== null`) whose `date` falls within the **week currently
      shown on Schedule** (Monday–Sunday `weekStart..weekStart+6`, updating
      when navigating previous/next/today week or loading a week URL). Count
      both draft and published assigned shifts; exclude open/unassigned
      shifts, approved leave, unavailable entries and shifts in other weeks.
      Paid work hours use the existing shift paid duration — scheduled
      start-to-end span minus unpaid break, matching schedule cost and
      `ShiftRecord.durationMinutes` — summed per employee; non-finite or
      non-positive durations contribute zero. Hours are rounded to the nearest
      0.01 (half-up from total paid minutes) before display. Existing
      cross-midnight timing behavior remains unchanged and a shift is
      attributed wholly to its work date (no overnight-shift week splitting is
      added; this use case has no overnight shifts). Employee search text does
      not change the counters.
    - The location filter scopes the counters: selecting a location counts only
      that location's shifts in the viewed week; `All locations` totals all
      locations. Counters refresh immediately without reload after drag/drop
      assignments, open-shift assignment, reassignment, edit/delete, publish,
      week navigation and location changes (using the existing schedule reload
      path). Counter values stay consistent with the manager-only weekly cost
      scope (draft+published assigned, location-scoped, open excluded).
    - A pure client/helper implementation (for example
      `src/lib/schedule-hours.ts` exporting an assigned-hours computation and
      formatter) is unit-testable for zero/partial/multiple/out-of-week/open
      and rounding cases; no new API response fields are required and
      employee-role responses must not gain any new data or UI.
57. **AC-57:** Single baseline location `Digipark Sydney` and manager-addable
    locations (Board direction 2026-12-28, `ANSWERS.md` Q-016):
    - Fresh local seed/reset (`npm run db:reset`) creates exactly one location
      named `Digipark Sydney` (id 1), with all seeded staff profiles' primary
      location set to it; the legacy `Kestrel Pavilion` and `North Quay`
      location rows no longer exist as seeded locations. The seeded business
      name remains `Kestrel Pavilion` (editable in Settings → Business), and
      seeded staff emails, roles, rates, areas, leave and all other seed rows
      stay unchanged; seed/reset remains deterministic and idempotent.
    - Fresh production bootstrap (`src/lib/bootstrap.ts`) creates the business,
      exactly one `Digipark Sydney` location (id 1), six areas and the private
      manager attached to that location; it does not create `North Quay` or a
      second location. The one-time `provision:staff` manifest/preflight
      requires `Digipark Sydney` (not `Kestrel Pavilion`/`North Quay`) and
      attaches all 24 accounts to it, keeping exact emails/roles/names/areas/
      rates/dates, reuse, atomic rollback, second-run/conflict refusal and
      secret-free output.
    - D1-compatible forward-only migration `migrations/007_phase13_location.sql`
      upgrades existing databases containing the legacy two-location
      baseline (`Kestrel Pavilion` id 1 and `North Quay` id 2): reassigns all
      references from the legacy `North Quay` row to the primary baseline
      location across `employee_profiles.primary_location_id`,
      `shifts.location_id`, `clock_sessions.location_id`,
      `timesheet_entries.location_id` and `shift_offers.target_location_id`
      (preserving every record and FK integrity), renames the primary baseline
      location in place to `Digipark Sydney` (preserving its id, address and
      state), then removes the legacy `North Quay` row. Manager-created custom
      locations and custom areas are preserved untouched; on a fresh empty
      database the migration inserts no rows (seed/bootstrap create the
      baseline); on a database already consolidated to `Digipark Sydney` it is
      a safe no-op; it applies cleanly through both `db.exec` and the
      split-statement remote D1 migration path.
    - Managers can continue to add/edit/delete locations easily via the
      existing Settings → Locations tab on desktop and manager mobile: a
      manager can create a new location (name/address/state), see it persist
      after reload and appear in the Schedule location filter and Staff
      primary-location select, delete an unused location and be blocked from
      deleting one in use; employees/unauthenticated users remain forbidden
      from location mutations. Existing location API validation, RBAC and
      consistent `{ error }` shapes remain intact; tests that previously
      relied on two seeded locations create a temporary second location via
      the manager API/locations UI instead (cleaning it up afterward), without
      weakening coverage.
    - Production D1 currently has two baseline locations (`Kestrel Pavilion`
      id 1 with all 24 provisioned profiles, `North Quay` id 2 unreferenced)
      and no shifts/clock/timesheet rows; after the approved release migration
      it must have exactly one location `Digipark Sydney` with all 24 profiles
      and zero orphaned location references, and live manager add/delete of a
      temporary location must succeed and restore the single baseline.
58. **AC-58:** Regression, documentation and release for RYA-95:
    - Documentation is updated consistently: `SPEC.md` (AC-56–AC-58),
      `ROADMAP.md` Phase 13, `TASKS.md` plan/evidence, `ANSWERS.md` Q-016,
      `MAP.md`; `README.md` covers the employee-strip assigned-hours counter
      (desktop, viewed week, paid hours minus breaks, draft+published
      assigned, location filter, two-decimal `hrs` format) and the single
      `Digipark Sydney` baseline location plus manager ability to add
      locations in Settings; `docs/CLOUDFLARE_DEPLOYMENT.md` covers migration
      `007_phase13_location.sql` (legacy two-location consolidation, references
      moved, custom locations preserved, safe fresh/already-migrated) and
      updated bootstrap/provisioning baseline; `AGENTS.md`/layout notes
      updated as needed. No secrets/credentials committed.
    - Existing tests/support fixtures are updated for the single location
      baseline without weakening coverage (`tests/acceptance/ac-01-seed.test.mjs`,
      `ac-09-to-18-schema.test.mjs`, `ac-19-to-23-schema.test.mjs`,
      `ac-29-to-32-schema.test.mjs`, `ac-34-gate.test.mjs`,
      `ac-38-bootstrap-health.test.mjs`, `ac-47-profile-security.test.mjs`,
      `ac-49-provision-staff.test.mjs`, `ac-51-migration-006.test.mjs`, and
      E2E fixtures/specs referencing seeded locations, including `e2e/support/`
      and `e2e/09-schedule.spec.ts`, `e2e/33-phase10-manager-mobile-admin.spec.ts`,
      `e2e/35-phase12-schedule.spec.ts` and new specs). New Node acceptance
      tests cover the schedule-hours helper/formatting/rules and migration 007
      on legacy/fresh/already-migrated/custom-location databases including all
      five location-referencing tables; Playwright covers the desktop 1280px
      hours counter (zero/draft+published/open excluded/location filter/week
      navigation/live drag updates/placement/no overflow) and manager adding
      and using a new location then deleting it. No `.skip`/`.only`; no
      assertions weakened.
    - At the exact phase HEAD: `npm run db:reset`, `npm run lint`,
      `npm run typecheck`, `npm test`, `npm run build`, `npm run gate`,
      `npm run test:e2e`, `npm run build:worker`, `git diff --check` and
      `git status --short` pass; Independent Verifier PASS and
      assessment-only PR-readiness PASS; at most 3 verify ⇄ fix rounds.
      Release (merge/push verified HEAD to `main`, approved CI pipeline
      applying migration 007 to D1, deploy `digipark`, smoke) occurs only
      after Independent Verifier PASS and explicit Board release approval per
      the current policy, followed by read-only D1/live verification of the
      single `Digipark Sydney` location, 24 intact profiles and live hours
      counter/location-add checks.
59. **AC-59:** Pay Category data model, default categories and migration 008
    (Board answers 2026-12-30, `ANSWERS.md` Q-017):
    - A pay category stores a trimmed, case-insensitively unique name and
      three integer AUD-cent hourly rates: **Normal (weekday/Saturday)**,
      **Sunday**, and **Public holiday** (no separate Saturday rate and no
      per-category overtime fields). Each employee profile is linked to zero
      or one pay category via a nullable `pay_category_id` foreign key
      (`employee_profiles.pay_category_id REFERENCES pay_categories(id)`);
      an employee can belong to at most one category at a time.
    - Fresh local seed/reset (`npm run db:reset`) creates exactly the three
      default categories, in this order and spelling: **Casual**
      (`normalRateCents=3305`, `sundayRateCents=4600`,
      `publicHolidayRateCents=7200`), **Part-time(Employees)** (`0/0/0`) and
      **Part-time(Managers)** (`0/0/0`). Fresh production bootstrap
      (`src/lib/bootstrap.ts`) creates the same three default categories on a
      fresh baseline. Seed/bootstrap remain deterministic and idempotent.
      Existing, reused and newly provisioned/created staff profiles start
      with **no pay category** (`pay_category_id` NULL) and keep their
      existing hourly rates; migration/seed/bootstrap never auto-assign staff
      by employment type or role and never change any existing
      `hourly_rate_cents` value.
    - D1-compatible forward-only migration
      `migrations/008_phase14_pay_categories.sql` creates the
      `pay_categories` table, adds the nullable
      `employee_profiles.pay_category_id` column (and index), and inserts the
      three default categories only when a baseline business row exists
      (existing/production database), guarded against duplicates; it inserts
      zero category rows on a fresh empty schema, preserves all existing
      staff rows/rates/roles/areas/locations untouched with null category,
      applies identically via `db.exec` and the split-statement D1 migration
      batch, and is a safe no-op for duplicate inserts on re-application.
      `provision:staff` remains compatible (new/reused accounts unassigned,
      existing manifest/rates/refusal/atomicity/secret-free behavior intact).
60. **AC-60:** Manager-only Pay Category API, CRUD, mass assignment and
    deletion semantics (Board answers 2026-12-30, `ANSWERS.md` Q-017):
    - All `/api/pay-categories` routes are manager-only server-side
      (`401 { error }` unauthenticated, `403 { error }` employee), use
      parameterised SQL and consistent `{ error }` shapes:
      - `GET /api/pay-categories` returns
        `{ "payCategories": [{ "id", "name", "normalRateCents",
        "sundayRateCents", "publicHolidayRateCents", "assignedEmployeeCount" },
        ...] }` ordered by id.
      - `POST /api/pay-categories` accepts exactly `{ name,
        normalRateCents, sundayRateCents, publicHolidayRateCents }` (all
        required; unknown keys `400`), validates trimmed non-empty name
        (max 120) and non-negative integer cents for all three rates
        (negative/fractional/non-number/unsafe values `400`), rejects
        case-insensitive duplicate names with `409`, and returns `201
        { "payCategory": { ... } }`.
      - `PATCH /api/pay-categories/{id}` accepts any subset of `{ name,
        normalRateCents, sundayRateCents, publicHolidayRateCents }` (unknown
        keys `400`), validates the same rules, returns `404` for missing id
        and `409` for duplicate names, returns `200 { "payCategory": { ... } }`,
        and atomically updates every assigned employee's
        `hourly_rate_cents` to the category's Normal rate in the same
        transaction when the Normal rate changes.
      - `PUT /api/pay-categories/{id}/employees` accepts exactly
        `{ employeeIds: number[] }` (valid positive integer staff user ids,
        duplicates rejected or deduplicated by the pinned contract; unknown
        staff/non-staff/invalid ids `400`/`404` with no writes), and
        atomically makes the submitted list the exact membership of that
        category: listed employees get `pay_category_id = id` (moving from
        any other category) and `hourly_rate_cents = category Normal rate`;
        employees previously in that category but omitted become unassigned
        (`pay_category_id` NULL) while keeping their last synced hourly rate
        as their individual rate. Re-submitting the same list is idempotent.
        Returns updated category/count and persisted membership without
        partial writes on failure.
      - `DELETE /api/pay-categories/{id}` uses query
        `?replacementCategoryId=<other-id>` to move assigned employees to
        another existing category, or `?unassignEmployees=true` to
        explicitly leave them unassigned; deleting an unused category needs
        neither. Deleting the last remaining category is rejected `409`;
        deleting an in-use category with neither option is rejected `409`;
        invalid/same-as-target/missing replacement or conflicting options
        fail atomically with no changes/partial writes; success returns
        `{ "ok": true, "deletedCategoryId": id, "replacementCategoryId":
        number|null, "moved": { "employeeCount": number } }`. With a
        replacement, moved employees get the replacement's
        `pay_category_id` and Normal-rate `hourly_rate_cents`; with explicit
        unassign they keep their last synced hourly rate and link becomes
        null.
    - Staff API integration: `GET /api/staff` (and staff responses used by
      the manager Staff/Pay Category UIs) includes `payCategoryId` and
      `payCategoryName` (nullable) while `hourlyRateCents` reflects the
      category Normal rate when assigned (staff responses remain manager-only;
      `/api/profile` continues to omit pay rates and omits category fields).
      `POST /api/staff` creates uncategorized staff as today.
      `PATCH /api/staff/{id}` cannot override an assigned employee's
      `hourlyRateCents` with a different value: the server preserves/derives
      the category Normal rate and rejects conflicting `hourlyRateCents`
      (`409`/`400 { error }`) with no writes; unchanged same-value or omitted
      rate updates for other fields continue to work.
61. **AC-61:** Manager-only `/pay-categories` page, navigation, mass-assignment
    UI and accessibility (Board answers 2026-12-30, `ANSWERS.md` Q-017):
    - A standalone `/pay-categories` page exists and is server-protected:
      unauthenticated page visits redirect to `/login`, employee accounts
      redirect to `/home`, managers can access it. Manager desktop primary
      navigation and manager mobile account drawer/menu include a visible
      **Pay Categories** link to `/pay-categories`; employee navigation shows
      no such link, and the existing manager routes/navigation remain intact.
      The page works on desktop 1280px and manager mobile 390px with no
      horizontal overflow and ≥40px touch targets.
    - The page lists all categories (including defaults) with name, formatted
      AUD Normal/Sunday/Public-holiday hourly rates (e.g. `$33.05/hr`,
      `$46.00/hr`, `$72.00/hr`), and assigned employee count. Managers can
      create a new category (name plus three rates), edit any existing
      category's name/rates (including the three defaults), and delete a
      category through an accessible confirmation dialog: for an in-use
      category the dialog shows affected count and requires choosing a
      replacement category or explicitly **Leave employees unassigned**
      before confirming (disabled until a choice is made); Cancel/Escape/
      backdrop close sends no request; the last remaining category cannot be
      deleted and errors surface in a visible `role="alert"`; saves show a
      visible `role="status"` confirmation and survive reload.
    - Each category exposes a mass-assignment employee checklist listing staff
      (name/email, with current category context) with checkboxes pre-ticked
      for that category's members; checking/unchecking and saving updates
      membership for that category in one request (moving employees ticked
      from another category, unassigning unticked members), persists across
      reload, and refreshes assigned counts/Staff display. Employee rows and
      category controls use visible labels, keyboard focus-visible styles and
      accessible names; API failures leave previous state intact and render
      `role="alert"`; no `.skip`/`.only` and no client-trusted authorization.
    - Staff UI shows each assigned employee's category name and derived
      Normal hourly rate; the hourly-rate field is read-only/disabled when a
      category is assigned with guidance that the rate is controlled by the
      category (edit the category or unassign the employee), while
      uncategorized staff keep the existing editable hourly-rate flow.
62. **AC-62:** Category day rates drive Staff display, Schedule cost and
    Payroll (Board answers 2026-12-30, `ANSWERS.md` Q-017):
    - For an employee assigned to a pay category, the category is the source
      of truth: `hourly_rate_cents` is kept synchronized to the category
      Normal rate on assignment and on Normal-rate edits, and all assigned
      employees immediately reflect changed rates without individual edits.
      Staff display shows the assigned category and derived rate; uncategorized
      staff keep their individual editable hourly rate. Existing staff with no
      category preserve their previous hourly-rate/payroll behavior exactly.
    - Schedule cost (`GET /api/schedule` manager-only `costs`, desktop day/
      weekly and manager mobile displays) uses each assigned employee's
      category day rate for each shift: Public holiday (configured public
      holiday date) → category Public-holiday rate; otherwise Sunday →
      category Sunday rate; otherwise weekday or Saturday → category Normal
      rate. Cost per shift remains `Math.round(durationMinutes ×
      dayRateCents / 60)`, daily = sum of day's shifts, weekly = sum of days;
      draft + published assigned included, open/unassigned excluded, location
      filter applied, search ignored. Uncategorized employees keep the
      existing normal-rate estimate for every shift. Category rate edits are
      reflected on subsequent schedule loads; employee schedule/calendar
      responses still omit costs, rates and category data.
    - Payroll draft previews and calculations use the assigned employee's
      category day rates directly instead of the global payroll day
      multipliers: ordinary pay for a day = `roundHalfUp(ordinaryMinutes ×
      dayRateCents / 60)` where day resolution is Public holiday > Sunday >
      weekday/Saturday (Saturday uses the Normal category rate); overtime
      still uses the existing daily threshold and global overtime multiplier
      applied on top of that day's effective category rate
      (`roundHalfUp(overtimeMinutes × dayRateCents × overtimeMultiplierBps /
      (60 × 10000))`); superannuation and PAYG estimate rules are unchanged.
      Uncategorized employees continue to use the existing `hourlyRateCents ×
      global weekday/Saturday/Sunday/public-holiday multipliers` behavior
      and existing golden checks (`$30/hr`, 9h weekday overtime, Sunday,
      public holiday) remain unchanged. Category golden checks include Casual
      8h weekday = `$264.40` ordinary, 8h Sunday = `$368.00`, 8h public
      holiday = `$576.00`, and 9h weekday = `$264.40` ordinary + `$49.58`
      overtime at the default 1.5× overtime multiplier (half-up). Draft pay
      runs recompute against current category rates; finalised payslips keep
      their immutable snapshotted amounts/lines and existing CSV/payslip
      flows continue to work. Category rate changes take effect immediately
      for future/draft calculations (no effective-dated rate history).
    - Payroll/payslip display and APIs remain manager/owner appropriate:
      employees only see their own payslips/rates as before; category
      management data is not exposed through employee schedule/calendar
      responses or profile APIs.
63. **AC-63:** Regression, documentation and release for RYA-99:
    - Documentation is updated consistently: `SPEC.md` (AC-59–AC-63),
      `ROADMAP.md` Phase 14, `TASKS.md` plan/evidence, `ANSWERS.md` Q-017,
      `MAP.md`; `README.md` covers the Pay Categories page/API, default
      categories and rates, mass assignment/unassignment, deletion/
      replacement rules, category-driven Staff/Schedule cost/Payroll
      behavior, and migration 008; `docs/CLOUDFLARE_DEPLOYMENT.md` covers
      migration `008_phase14_pay_categories.sql` (fresh-empty safety,
      existing-baseline default inserts, existing staff unassigned/no rate
      changes, forward-only rollback guidance) and updated bootstrap/
      provisioning/live verification notes; `AGENTS.md` layout/migrations
      notes mention `008_phase14_pay_categories`; no secrets/credentials/
      generated DB files committed.
    - New Node acceptance tests cover default category seed/bootstrap/
      migration 008 (legacy baseline with staff/custom data, fresh empty,
      split-statement D1 path, idempotent inserts, no auto-assignment and
      unchanged hourly rates), pay-category API validation/RBAC/CRUD/
      assignment/delete-replace/unassign/last-category/atomicity and Staff
      API sync/rejection rules, pure schedule-cost and payroll calculation
      day-rate behavior (including Casual `$33.05/$46/$72` goldens and
      uncategorized fallback). New Playwright spec covers manager desktop
      1280px and manager mobile 390px Pay Categories page: list/format rates,
      create/edit/delete with replacement/unassign/cancel/Escape/error,
      mass-assign tick/uncheck/save/reload and moving between categories,
      Staff read-only derived rate vs uncategorized edit, Schedule Sunday/
      public-holiday cost using category rates, payroll draft preview
      reflecting category rates, employee/unauthenticated RBAC, no horizontal
      overflow; existing superseded test assertions are updated without
      weakening or skipping.
    - At the exact phase HEAD after implementation: `npm run db:reset`,
      `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
      `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
      `git diff --check` and `git status --short` pass; Independent Verifier
      PASS and assessment-only PR-readiness PASS; at most 3 verify ⇄ fix
      rounds. Release (merge/push verified HEAD to `main`, approved CI
      pipeline applying migration 008 to D1, deploy `digipark`, smoke)
      occurs only after Independent Verifier PASS and explicit Board release
      approval per current policy, followed by read-only D1/live verification
      that the three default categories exist with exact rates, all 24
      pre-existing staff remain unassigned with unchanged hourly rates, and
      live manager Pay Categories create/edit/assign/delete/Schedule cost/
      payroll preview flows pass and clean up temporary data.
64. **AC-64:** Default Week Template data model, seed/bootstrap, migration 009
    and manager-only template API (RYA-104; `ANSWERS.md` Q-018):
    - New `week_template_slots` table: `id INTEGER PRIMARY KEY AUTOINCREMENT`,
      `area_id INTEGER NOT NULL REFERENCES areas(id)`, `start_time TEXT NOT
      NULL` and `end_time TEXT NOT NULL` (`HH:MM`), `break_minutes INTEGER NOT
      NULL DEFAULT 0 CHECK (break_minutes >= 0)`, `active_days TEXT NOT NULL`
      (canonical seven-character Monday–Sunday `'1'`/`'0'` string, at least one
      `'1'`), `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, plus an
      index on `area_id`. Each shift area (including manager-created custom
      areas) may define zero or more template slots; each slot stores start
      time, end time, unpaid break minutes and active days of the week
      (Mon–Sun, supporting weekday-only, weekend-only, split-day and
      multi-slot patterns). Template slots carry no location, employee, notes
      or status.
    - Fresh local seed/reset (`npm run db:reset`) and fresh production
      bootstrap (`src/lib/bootstrap.ts`) create exactly six default slots, in
      this order and with these exact values:
      1. `Manager/Supervisor` — 09:00–17:00, 30 break, Mon–Fri (`1111100`)
      2. `Retail` — 09:00–17:00, 30 break, Mon–Sun (`1111111`)
      3. `Birthday Party` — 10:00–16:00, 0 break, Fri–Sun (`0000111`)
      4. `Reception and 7D Cinema` — 09:00–17:00, 30 break, Mon–Sun
         (`1111111`)
      5. `Guest Experience` — 09:00–17:00, 30 break, Mon–Sun (`1111111`)
      6. `7D` — 09:00–17:00, 30 break, Mon–Sun (`1111111`)
      Seed/bootstrap remain deterministic and idempotent (no duplicate default
      slots on repeated runs).
    - D1-compatible forward-only migration
      `migrations/009_phase15_week_shift_templates.sql` (no transaction
      control, `PRAGMA`, `VACUUM`, `ATTACH` or `DETACH`) creates the table and
      index and inserts those six default slots only when a baseline business
      row exists and the matching baseline area row exists, guarded against an
      existing identical slot (same area, start/end, break and active days).
      Existing databases keep all staff, areas (including custom areas),
      shifts, timesheets, pay categories and other data untouched; custom
      areas receive no seeded slots. A fresh empty schema inserts zero slots
      (seed/bootstrap own the defaults). It applies identically through
      `db.exec` and the split-statement D1 migration batch, and re-application
      is duplicate-safe.
    - Area deletion compatibility (AC-52 preserved): `DELETE /api/areas/{id}`
      removes any `week_template_slots` belonging to the deleted area in the
      same atomic batch; when a replacement area is supplied, slots of the
      deleted area are removed while the replacement area's slots remain
      unchanged. Deleting an area referenced only by template slots succeeds
      without a replacement; existing four usage-count fields and responses
      remain unchanged.
    - Manager-only API (401 `{ error }` unauthenticated, 403 `{ error }`
      employee, parameterised SQL, consistent `{ error }` validation):
      - `GET /api/week-template` returns `200 { "slots": [...] }` ordered by
        `areaId`, `startTime`, `endTime`, `id`; each slot is `{ id, areaId,
        areaName, areaColour, startTime, endTime, breakMinutes, activeDays }`
        where `activeDays` is an ordered array of lowercase weekday names
        (`"monday"`…`"sunday"`), normalized Monday–Sunday.
      - `POST /api/week-template` accepts exactly `{ areaId, startTime,
        endTime, breakMinutes?, activeDays }` (unknown keys `400`;
        `breakMinutes` defaults to 0; `areaId` must reference an existing
        area `400`; `startTime`/`endTime` valid `HH:MM`, different and span
        <= 24h; `breakMinutes` integer >= 0 and less than span; `activeDays`
        non-empty array of unique valid weekday names), returns `201 { "slot":
        {...} }`.
      - `PATCH /api/week-template/{id}` accepts any subset of the same fields
        (unknown keys `400`, invalid id/values `400`, missing slot `404`,
        merged validation), updates `updated_at` and returns `200 { "slot":
        {...} }`.
      - `DELETE /api/week-template/{id}` returns `200 { "ok": true,
        "deletedSlotId": id }` or `404` for a missing slot.
65. **AC-65:** Explicit Load default shifts, Copy previous week and Week
    template manager UI (RYA-104; `ANSWERS.md` Q-018):
    - `POST /api/schedule/load-defaults` (manager-only, exact body `{ weekStart,
      locationId }`; unknown/invalid/unknown location/`weekStart` not a Monday
      `400`, 401/403, `{ error }`) atomically creates unassigned `draft`
      shifts for the viewed Monday–Sunday week at the requested location from
      the persisted Default Week Template: for every template slot and each of
      the seven dates whose weekday is active in that slot, a candidate shift
      has `employeeId: null`, `status: "draft"`, that `locationId`, the slot's
      `areaId`, the date, and the slot's `startTime`/`endTime`/`breakMinutes`
      with `notes: ""`. A candidate is skipped when any existing shift already
      matches the same `locationId`, `date`, `areaId`, `startTime`, `endTime`
      and `breakMinutes` (regardless of existing employee, status or notes).
      All remaining inserts happen in one atomic `db.batch()` with no
      notifications; existing shifts are never modified, repeated calls do not
      duplicate slots, and an empty template creates zero shifts. Returns `200
      { "createdCount", "skippedCount", "shifts": [ShiftRecord...] }` (newly
      created records). Browsing or navigating to any week never auto-creates
      shifts; only this explicit action does.
    - `POST /api/schedule/copy-week` (manager-only, exact body `{ weekStart,
      locationId, mode }` with `mode` `"slots"` or `"assigned"`; unknown
      keys/invalid values/location/weekStart `400`, 401/403) reads the previous
      Monday–Sunday week (`weekStart − 7 days` through `weekStart − 1 day`)
      for that location (draft and published, assigned, unassigned and open),
      and attempts to create each as a `draft` on `date + 7 days` preserving
      `areaId`, `locationId`, `startTime`, `endTime`, `breakMinutes` and
      `notes`. A source shift is skipped (`skippedExistingCount`) when the
      target location already has a shift with the same target date, area,
      start/end and break (any employees/status/notes). In `"slots"` mode every
      created shift has `employeeId: null`. In `"assigned"` mode the source
      `employeeId` is kept only when the source employee exists and is active,
      has no approved leave on the target date, and has no hard interval
      overlap with any existing shift for that employee (any status/location)
      or any earlier assigned copy in the same request; otherwise the copy is
      created unassigned and reported in `unassigned` with `{ sourceShiftId,
      date, employeeId, employeeName, reason }` where `reason` is
      `"inactive"`, `"leave"` or `"conflict"`. Source-unassigned shifts remain
      unassigned drafts and are not conflict entries. All inserts run in one
      atomic `db.batch()` with no notifications and no modification of existing
      shifts; returns `200 { "mode", "createdCount", "skippedExistingCount",
      "created": [ShiftRecord...], "unassigned": [...] }` (empty previous week
      returns zero counts/arrays).
    - Manager Schedule (desktop and manager mobile) exposes a **Week template**
      control in the toolbar (`data-testid="week-template-button"`,
      accessible name **Week template**) and another entry inside the Manage
      shift areas panel; both open an accessible dialog (`data-testid=
      "week-template-dialog"`) listing the slots with area name, start–end,
      unpaid break minutes and active days, and allowing add/edit/delete of
      slots for any live area (including custom areas) with Monday–Sunday
      checkboxes, validation errors in `role="alert"`, status in
      `role="status"`, persisted CRUD across reload, Cancel/Escape/backdrop
      no-write close, focus management, >=40px mobile targets and no
      horizontal overflow at 1280px/390px. Employees never see the control or
      dialog and receive 403 from template APIs.
    - Manager toolbar exposes **Load default shifts**
      (`data-testid="load-default-shifts-button"`) and **Copy previous week**
      (`data-testid="copy-previous-week-button"`) at all times; when the viewed
      week has zero shifts in the current location scope, a prominent
      empty-week banner (`data-testid="empty-week-banner"`) is shown with both
      actions. When `All locations` is selected, both actions use the
      first/default location (same convention as the empty-cell Add shift
      drag/drop), display that target location, and never create shifts for all
      locations. Clicking **Load default shifts** immediately calls the API for
      the viewed week/target location (no confirmation), reloads the schedule,
      and shows a `role="status"` summary of created and skipped counts; errors
      show `role="alert"`. Clicking **Copy previous week** opens an accessible
      confirmation dialog (`data-testid="copy-week-dialog"`) with two radio
      options — **Slots only (Recommended)** (default) and **Include assigned
      staff** — a target week/location summary, confirm and Cancel; no request
      until confirm, Cancel/Escape/backdrop sends no request, errors use
      `role="alert"`, and success reloads showing a `role="status"` summary
      including created/skipped counts and, in assigned mode, the list/count of
      unassigned conflicts with their reasons. Offline mutation failures show
      `role="alert"` and are not replayed/queued. Newly created unassigned
      drafts keep cost at `$0.00` and employee hours unchanged.
66. **AC-66:** One-click Copy/Clone on every shift card (RYA-104;
    `ANSWERS.md` Q-018):
    - Manager-only `POST /api/shifts/{id}/clone` accepts exactly `{}` (unknown
      keys or malformed body `400`, invalid id `400`, missing source `404`,
      401/403, `{ error }`) and atomically creates a new shift with the same
      `date`, `areaId`, `locationId`, `startTime`, `endTime`, `breakMinutes`
      and `notes` as the source, explicitly `employeeId: null` and `status:
      "draft"`, regardless of whether the source is assigned/unassigned,
      draft/published or has linked timesheet entries. It performs no employee
      conflict validation and creates no notifications; returns `201 { "shift":
      ShiftRecord, "warnings": [] }`. Existing `POST /api/shifts/{id}/duplicate`
      behavior and tests remain unchanged.
    - Every manager shift card — desktop `shift-block`, manager mobile day row
      `mobile-shift`, and manager mobile week block `deputy-week-block` —
      exposes a direct Copy button (`data-testid="copy-shift"`, accessible
      name **Copy**, with a `title` tooltip) for assigned or unassigned and
      draft or published shifts. One click calls the clone API immediately
      without confirmation, reloads the schedule, and renders the new shift in
      the same date/cell as an unassigned draft empty-slot card while leaving
      the source untouched; live cost/hour counters exclude the new unassigned
      draft. Errors surface in `role="alert"` without partial UI changes;
      offline failures show `role="alert"` with no replay. Employees never see
      Copy or manager actions.
    - The optional "Copy to other days…" multi-day picker in the Edit Shift
      dialog is deferred and not part of Phase 15.
67. **AC-67:** Empty-slot draft distinction, one-click draft delete and compact
    accessible cards (RYA-104; `ANSWERS.md` Q-018):
    - Unassigned `draft` shifts (`employeeId === null && status === "draft"`)
      are visually distinct lighter/dashed **empty slot** cards (different
      background/border from assigned drafts, published assigned shifts and
      published open shifts) on desktop and manager mobile day/week views, and
      expose `data-empty-slot="true"` on `shift-block`, manager `mobile-shift`
      and manager `deputy-week-block` (absent/false for other shifts). Existing
      `data-status`, `data-open`, `data-shift-id`, `data-date` attributes and
      existing "Open"/"Open Shift" text remain present, plus a visible empty
      slot label/badge; published open shifts keep their existing open styling
      and legend keys/counts remain intact. Employees never see draft cards.
    - Manager schedule `GET /api/schedule` shift records include
      `hasLinkedTimesheets: boolean` (true when at least one
      `timesheet_entries.shift_id` references the shift); employee responses
      remain unchanged and expose no draft/template data. Draft cards on
      desktop and manager mobile day/week expose a direct Delete button
      (`data-testid="delete-shift"`, accessible name **Delete**, title tooltip)
      only when `hasLinkedTimesheets` is false; one click calls the existing
      `DELETE /api/shifts/{id}` immediately without confirmation, removes the
      card on success by reloading, and surfaces 409/API/network errors in
      `role="alert"` while keeping the card. Drafts with linked timesheets do
      not render quick Delete; published cards never render quick Delete and
      retain the existing Edit-dialog Delete flow and linked-timesheet 409
      protection (`DELETE` enforces manager RBAC and linked-timesheet guard
      server-side regardless).
    - Desktop shift cards stay tidy inside the seven-column grid without
      vertical bloat or action-button wrapping: compact icon/action buttons
      with `title` tooltips and explicit `aria-label`s (Copy, Assign, Delete on
      eligible drafts, Edit), no action-row wrapping/overflow at 1280px, and
      existing accessible names/tokens "Assign" (`assign-shift`) and "Edit"
      preserved. Clicking a card's non-action body or Edit opens the Edit shift
      dialog; action button clicks do not open it; existing drag-and-drop and
      accessible Assign behavior remain intact. Manager mobile day/week cards
      keep Copy/Assign/Delete (draft) buttons at >=40px touch targets, wrap
      actions within the card as needed, and have zero horizontal overflow at
      390px. All new buttons have visible focus, keyboard activation, tooltips
      and accessible names; existing schedule toolbar, legend, dialog and
      drag/drop behavior remains green.
68. **AC-68:** Safeguard Publish all drafts against accidental open shifts
    (RYA-104; `ANSWERS.md` Q-018):
    - `POST /api/shifts/publish-all` remains manager-only (401/403) and accepts
      `{ weekStart, locationId?, mode? }` (unknown keys `400`; invalid
      location/weekStart/mode `400`; `{ error }` shapes) where `mode` is
      `"assigned"`, `"assigned_and_delete_unassigned"` or `"all"`, and an
      omitted mode defaults safely to `"assigned"`. It scopes drafts to the
      viewed Monday–Sunday week and optional location. It returns `200 { mode,
      published, shifts, warnings, assignedPublished, openPublished,
      unassignedDeleted, unassignedRemaining }` (`published` total newly
      published shifts, `shifts` published records, `warnings` array):
      - `"assigned"`: validate and publish only assigned drafts (employeeId not
        null) with existing timing/active-employee/conflict/pairwise checks;
        unassigned drafts remain `draft` untouched; `assignedPublished` count,
        `openPublished: 0`, `unassignedDeleted: 0`, `unassignedRemaining`
        count in scope.
      - `"assigned_and_delete_unassigned"`: validate/publish assigned drafts
        and delete all unassigned drafts in scope; if any unassigned draft has
        linked timesheet entries reject `409` with zero changes;
        `unassignedDeleted` count, `unassignedRemaining: 0`; notifications only
        for assigned employees.
      - `"all"`: existing semantics, publishing assigned drafts and unassigned
        drafts as published Open shifts after validation; `openPublished`
        count, no deletes/remaining.
      - All updates, deletes and notifications run in one atomic batch; any
        validation failure (`400`/`409`) leaves every draft, delete and
        notification unchanged (all-or-nothing). Omitted mode with only
        assigned drafts matches legacy publish results; with unassigned drafts
        it leaves them as drafts.
    - Schedule UI: clicking **Publish all drafts** in a scope with only
      assigned drafts (`assignedDrafts > 0`, `unassignedDrafts === 0`) calls
      the API immediately with `mode: "assigned"` as before. When any
      unassigned drafts exist in the viewed week/location scope, it opens an
      accessible confirmation dialog (`data-testid="publish-all-dialog"`,
      role dialog) showing the counts (e.g., "18 assigned drafts, 4 unassigned
      drafts") and three radio options: (1) **Publish assigned shifts only**
      (default/recommended; leave unassigned slots as drafts), (2) **Publish
      assigned shifts & delete unassigned drafts**, (3) **Publish all
      (including unassigned as Open shifts)**. Confirming sends the selected
      mode; Cancel/Escape/backdrop closes with no request and no changes;
      errors use `role="alert"`; success closes, reloads and shows
      `role="status"`. Dialog is focus-managed, labelled, keyboard accessible
      and >=40px touch targets on mobile. Employees never see the button/dialog
      and receive 403 from the API; existing assigned-only publish-all flows
      and tests remain green.
69. **AC-69:** Regression, documentation, tests and release for RYA-104:
    - New Node acceptance tests cover: migration
      `009_phase15_week_shift_templates.sql` on a legacy 001–008 database
      (preserves all staff/areas/custom areas/shifts/timesheets/pay categories
      and inserts exactly the six default slots only for matching baseline
      areas), fresh empty schema (zero rows), split-statement D1 parity,
      duplicate-safety, schema/index exactness and forward-only policy; seed/
      bootstrap defaults/exact fields/order and idempotency; template CRUD
      validation/ordering/RBAC/atomicity and area-delete slot cleanup; load
      defaults active-day/week filtering, location scope, duplicate skip,
      repeated-call idempotency, atomic failure rollback and RBAC;
      copy-week `slots`/`assigned` modes preserving fields including notes,
      skipping existing exact slots, invalid/inactive/leave/conflict handling,
      unassigned summary and atomicity/RBAC; clone-as-unassigned-draft from
      assigned/published/draft/linked-timesheet sources, same-date field
      preservation, 404/400/RBAC and unchanged existing duplicate behavior;
      publish-all all modes including assigned-only, delete-unassigned,
      publish-open, omitted safe default, counts/response, validation-failure
      all-or-nothing and RBAC; manager `hasLinkedTimesheets` and employee
      privacy/omission; service-worker mutation caching unchanged.
    - New Playwright spec (for example `e2e/38-phase15-schedule-ux.spec.ts`)
      covers desktop 1280px and manager mobile 390px: Week template dialog from
      toolbar and Manage shift areas (list/add/edit/delete/validation/reload/
      custom area/≥40px/no overflow); empty-week banner and Load default shifts
      weekday filtering/repeat skip/no auto-create on week navigation; Copy
      previous week dialog options/cancel/Escape/result/conflict summary; Copy
      on assigned/unassigned/draft/published desktop and mobile day/week
      creating same-date unassigned drafts; draft quick Delete, hidden for
      published/linked, error alert; empty-slot visual attributes/classes;
      compact desktop no-wrap/no vertical bloat, mobile ≥40px targets/no
      horizontal overflow; card body/Edit opens Edit dialog; drag-and-drop and
      Assign fallback preserved; publish-all assigned-only immediate vs mixed
      dialog counts/default/three modes/Cancel/Escape/error; employee and
      unauthenticated RBAC (UI hidden, 401/403 APIs); cost `$0.00`/hours
      `0.00 hrs` unaffected by unassigned drafts. Superseded existing test
      assertions/fixtures are updated without weakening or skipping; no
      `.skip`/`.only`.
    - Documentation is updated consistently: `SPEC.md` (AC-64–AC-69),
      `ROADMAP.md` Phase 15, `TASKS.md` plan/evidence, `ANSWERS.md` Q-018,
      `MAP.md`; `README.md` covers the Default Week Template defaults/editing,
      Load default shifts behavior/dedupe/no auto-create, Copy previous week
      modes/conflict handling, one-click clone-as-unassigned-draft, empty-slot
      visual/draft quick delete/compact actions, publish-all safeguard modes,
      new APIs/RBAC and migration 009; `docs/CLOUDFLARE_DEPLOYMENT.md` covers
      migration `009_phase15_week_shift_templates.sql` (fresh-empty safety,
      existing baseline default slot inserts, custom area preservation,
      forward-only rollback guidance, live verification); `AGENTS.md` layout/
      migrations notes mention `009_phase15_week_shift_templates` and the
      schedule workflow APIs/routes; no secrets/credentials/generated DB files
      committed.
    - At the exact Phase 15 HEAD after implementation: `npm run db:reset`,
      `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
      `npm run gate`, `npm run test:e2e`, `npm run build:worker`,
      `git diff --check` and `git status --short` pass; Independent Verifier
      read-only PASS at the exact SHA writing `.pipeline/verify-<short-sha>.md`
      and assessment-only PR-readiness PASS; at most 3 verify ⇄ fix rounds.
      Release (merge/push verified HEAD to `main`, approved GitHub Actions
      pipeline applying migration 009 to D1, deploy `digipark`, smoke) occurs
      only after Independent Verifier PASS and explicit Board release approval
      per current policy, followed by read-only D1/live verification that
      migration 009 and the six default template slots are present with
      existing data/profiles/areas preserved, and live manager desktop 1280px +
      manager mobile 390px template/edit/load default shifts/copy previous
      week/clone/draft quick delete/publish-all modes/RBAC checks pass and clean
      up without auto-creating or auto-publishing unintended shifts.

## In scope

- Single-business workspace (one seeded Australian business, one baseline
  location `Digipark Sydney` expandable by managers, multiple areas/roles,
  seeded manager + employee accounts, demo credentials).
- Email/password authentication with server-side sessions and manager/employee
  RBAC; staff/HR management; business settings, locations and areas.
- Rostering: desktop Week-by-Area schedule grid, mobile weekly/day schedule,
  deadline-free draft/publish workflow, shift CRUD/duplicate, open shifts and
  requests, conflicts/unavailability warnings, availability, leave/time-off
  with balances, shift offers and swaps with manager approval, personal
  calendar.
- Timesheets: mobile/desktop clock in/out for scheduled or unscheduled shifts,
  unpaid breaks, notes, variance vs scheduled shift, manual entries, manager
  edit/approve/reject/bulk-approve/reopen, employee pending edits, status
  pills and week summaries.
- Payroll (Australia payroll-ready): configurable pay rules and public
  holidays, pure calculation engine with overtime/penalty loadings, weekly or
  custom pay runs, allowances/deductions, superannuation and PAYG estimate,
  locking, payslips, CSV export, pay history.
- Team engagement: news feed announcements (manager-authored) and team
  messaging (company channels + DMs, unread counts and filters).
- Notifications (bell/popover on desktop, list on mobile) for schedule,
  timesheet and payslip events.
- Responsive Deputy-inspired design systems for desktop and mobile, installable
  PWA manifest/icons/service worker, offline read-only cache of schedule and
  timesheets, online-only writes.
- Local SQLite persistence, seeded demo data, reset script, automated unit/
  integration and Playwright E2E tests, local gate and docs.
- Cloudflare hosting (Board-approved 2026-12-25): Cloudflare Workers runtime
  via vinext with Cloudflare D1 persistence, clean production bootstrap with a
  private manager account, GitHub Actions gate → migrate → build → deploy plus
  smoke-check automation, and deployment/rollback/secret runbook targeting the
  `digipark` Worker on Cloudflare's free `*.workers.dev` URL.
- Manager mobile Deputy UI/UX parity (Board-clarified 2026-12-26, RYA-66):
  manager accounts at mobile viewports use the same Deputy mobile shell,
  four-tab pill navigation, account drawer, Preferences/dark theme/festive
  options and simplified Home clock card as employees across every manager
  route (Home, Schedule, Timesheets, Team, Payroll, Staff, Settings, Leave,
  Availability, Calendar, Notifications, Profile, Shift details and Payslip),
  preserving all manager capabilities; manager desktop pages are not
  redesigned.
- Staff onboarding and self-service account security (Board-clarified
  2026-12-27, RYA-78): one-time atomic provisioning of the 24 named
  `@digipark.com.au` production staff accounts (5 managers, 19 employees,
  initial password `Demo1234`, safe placeholder profiles, blank last names for
  single-word names); normal Staff creation defaults to `Demo1234`; `/profile`
  self-service sign-in-email prefix change (fixed `@digipark.com.au` domain)
  and password change with current-password verification, explicit in-app
  confirmation dialogs and all-session sign-out.
- Manager schedule enhancement (Board-clarified 2026-12-28, RYA-84): six fixed
  default shift areas (`Manager/Supervisor`, `Retail`, `Birthday Party`,
  `Reception and 7D Cinema`, `Guest Experience`, `7D`) replacing the legacy
  four with a D1-compatible migration; inline manager add/delete of shift
  areas on the Schedule page synced with Settings → Areas, including atomic
  reassignment of existing staff/shift/clock/timesheet references before
  deletion; manager-only daily and weekly base hourly-rate cost totals on
  desktop columns and manager mobile (selected day + week); and a desktop
  left-hand active-employee list with drag-and-drop onto open, filled
  (confirmation before overwrite) and empty (prefilled Add shift dialog)
  targets plus an accessible non-drag Assign fallback on desktop and manager
  mobile.
- Manager employee hours counter and single baseline location (Board-clarified
  2026-12-28, RYA-95, `ANSWERS.md` Q-016): desktop manager employee
  drag-and-drop strip shows each active employee's current-viewed-week
  assigned paid hours rounded to two decimals with `hrs` suffix; baseline
  location consolidated to one `Digipark Sydney` location in local seed,
  production bootstrap/provisioning and existing databases via an in-place
  migration, with manager Settings → Locations add/edit/delete retained for
  adding more locations later.
- Manager pay categories (Board-clarified 2026-12-30, RYA-99, `ANSWERS.md`
  Q-017): standalone manager-only `/pay-categories` page/API for creating,
  editing and deleting pay categories with Normal/Sunday/Public-holiday
  hourly rates (defaults Casual `$33.05/$46.00/$72.00`,
  Part-time(Employees) and Part-time(Managers) `$0.00/$0.00/$0.00`), mass-
  assigning staff to one category via a checklist, atomic replacement/
  unassignment on delete, category as source of truth for assigned staff
  hourly rate, and category day-rate calculations in Schedule cost and
  Payroll while uncategorized staff retain existing behavior; seed/bootstrap/
  migration 008 leave existing staff unassigned.
- Manager schedule workflow (Board-specified 2026-12-30, RYA-104,
  `ANSWERS.md` Q-018): persisted manager-editable Default Week Template
  (start/end/unpaid break/active Mon–Sun days per area, multiple slots per
  area) with six seeded defaults and editable Week template dialog; explicit
  1-click Load default shifts (never auto-populating on week navigation) and
  Copy previous week dialog (slots-only default or include-assigned-staff with
  conflict/unassigned summary); one-click Copy/Clone on every desktop and
  manager-mobile shift card creating an unassigned draft on the same date;
  lighter/dashed empty-slot styling for unassigned drafts, direct draft
  Delete when no linked timesheet, compact accessible actions (desktop
  no-wrap; manager mobile >=40px targets/no overflow); and publish-all
  safeguard dialog/modes so unassigned drafts are not accidentally broadcast
  as Open shifts.

## Out of scope

- Multi-tenant SaaS signup, multiple businesses/organisations, org switching
  or public account creation.
- Statutory payroll compliance: ATO STP lodgement, official PAYG tax tables/
  withholding certification, superannuation fund choice/payments, Fair Work
  award interpretation certification, bank payments, payslip legal compliance.
- Native iOS/Android apps, offline write queue/sync, push notifications,
  real-time websockets/chat presence.
- Deeper HR (documents, onboarding checklists, certifications/expiry tracking,
  performance, recruitment), tasks/checklists, AI auto-scheduling or AI
  assistance, payroll provider integrations (Xero/MYOB/QuickBooks), SMS/email
  delivery, file/photo uploads, maps/GPS geofencing, biometrics/2FA, audit log
  UI beyond stored metadata.
- Cloudflare Paid-plan features, custom domains/DNS, multi-region failover,
  database migration of any pre-existing local `data/harbourline.db` into
  production, other cloud providers, or unapproved release actions. The
  original local-only rule was amended by the Board on 2026-12-25 for
  Cloudflare Workers + D1 Free: push-to-main and auto-deploy are permitted
  **only** after an independent verifier PASS through the approved CI/CD
  pipeline (or explicit Board approval); secrets remain out of the repo.
- Redesigning manager desktop pages or changing employee mobile/desktop
  visuals beyond preserving existing behavior (RYA-66 is manager-mobile-only;
  desktop manager keeps the existing desktop harbourline design).
- Email delivery, password-reset emails or email-verification links for
  profile changes (confirmation is in-app with current-password verification);
  changing the sign-in email domain away from `@digipark.com.au`; arbitrary
  external-domain sign-in emails; self-service signup; automatic ongoing
  provisioning beyond the Board-approved one-time 24-account RYA-78 manifest
  (no external HR/CSV import).
- Untailored payroll penalty/overtime/loading-aware schedule cost estimates
  beyond the category Normal/Sunday/Public-holiday day rates (schedule cost
  uses category day rates for assigned staff and the simple base normal-rate
  estimate for uncategorized staff; it does not model overtime), showing cost
  or hourly rates to employee accounts, touch drag-and-drop on mobile as the
  primary assignment gesture, mutating shifts by dropping on an empty cell
  without the Add shift dialog, deleting the last remaining shift area, or
  permanently immutable/locked shift areas (managers may delete/rename areas
  with the documented reassignment flow).
- Employee assigned-hours counters on mobile/accessible pickers or outside the
  desktop manager drag-and-drop strip; counting open/unassigned shifts, leave
  or unavailable entries as work hours; overnight-shift week-boundary
  splitting (no overnight shifts are used); deleting manager-created custom
  locations during baseline migration; or renaming the business/brand away
  from Kestrel Pavilion/harbourline without a separate Board request.
- Pay-category features beyond the Board answers: separate Saturday or
  per-category overtime/threshold fields (Saturday uses the Normal category
  rate and global overtime rules still apply), multiple categories per
  employee or category precedence, auto-assigning existing staff on
  migration/seed/seed reset, effective-dated rate history or retroactive
  recalculation of finalised payslips, employee-visible pay-category
  management or pay-category data in employee schedule/profile responses,
  and auto-syncing pay categories from employment type/role.
- Schedule workflow extras beyond RYA-104's required scope: the optional
  Edit-dialog "Copy to other days…" multi-day picker (deferred), multiple
  named templates or per-location/per-employee templates, template fields
  beyond start/end/unpaid break/active weekdays (no template notes or
  employee/status), drag-and-drop template editing, automatic shift creation
  on browsing or loading a week, automatic draft publishing, hard-blocking
  managers from deleting/renaming areas with template slots, recurring-series
  shifts, or changing employee draft/open visibility rules.

## Requirements

### Workspace, seed and credentials

- App brand: **harbourline**. Seeded business: **Kestrel Pavilion**
  (`Australia/Sydney`, AUD, week starts Monday) with a single baseline location
  **Digipark Sydney** (RYA-95, `ANSWERS.md` Q-016; managers can add more
  locations via Settings → Locations), and the six fixed default shift areas
  (RYA-84, `ANSWERS.md` Q-015): `Manager/Supervisor` (`#40406d`), `Retail`
  (`#ba4993`), `Birthday Party` (`#d97706`), `Reception and 7D Cinema`
  (`#108f6e`), `Guest Experience` (`#1f77bc`), `7D` (`#7c3aed`). Existing
  databases are upgraded by `migrations/006_phase12_schedule_areas.sql`, which
  renames the four legacy baseline areas in place (`Floor Lead` →
  `Manager/Supervisor`, `Guest Desk` → `Guest Experience`, `Reception` →
  `Reception and 7D Cinema`, `Kitchen` → `Retail`) and adds `Birthday Party`
  and `7D`; `migrations/007_phase13_location.sql` consolidates the legacy
  two-location baseline (`Kestrel Pavilion` + `North Quay`) to the single
  `Digipark Sydney` location while preserving references and custom
  locations.
- Seeded accounts (all passwords `demo1234`, hashed in SQLite; documented in
  `README.md`):
  - manager: `maya@kestrel.test` (Maya Lin, manager, $45.00/hr,
    Manager/Supervisor)
  - employees: `owen@kestrel.test` (Owen Patel, full-time, Manager/Supervisor,
    $32.50), `tessa@kestrel.test` (Tessa Brooks, part-time, Guest Experience,
    $30.00), `liam@kestrel.test` (Liam Novak, casual, Guest Experience,
    $29.50), `sora@kestrel.test` (Sora Chen, casual, Guest Experience,
    $29.00), `nadia@kestrel.test` (Nadia Reyes, part-time, Reception and 7D
    Cinema, $28.50), `rianna@kestrel.test` (Rianna Pereira, casual, Retail,
    $27.00), `vincent@kestrel.test` (Vincent Chen, full-time, Retail,
    $28.00), `elizabeth@kestrel.test` (Elizabeth Petrova, full-time,
    Manager/Supervisor, $33.00).
- Seed contains sample shifts for the current week/next week relative to seed
  date, a few past timesheets (pending + approved), leave requests, seeded
  news post, seeded Team channel messages and a seeded DM conversation, seeded
  leave balances (annual 20 days, sick 10 days for full-time/part-time; 0 for
  casual unless edited), and seeded Australian NSW public holidays.
- No public signup/multi-tenant routes. Authentication cookie name documented
  in README; sessions are revocable rows in SQLite.
- Onboarding/account-security exception (Board-approved 2026-12-27, RYA-78,
  `ANSWERS.md` Q-014): production still never runs the demo seed and never
  contains seeded demo accounts or lowercase `demo1234`; however the 24 named
  RYA-78 production staff accounts are provisioned with initial password
  `Demo1234` (capital D) and safe placeholder profiles, and normal
  manager-created Staff accounts default to `Demo1234`. `/profile` supports
  changing the account's own sign-in email local part under the fixed
  `@digipark.com.au` domain and own password; both require current password and
  an explicit in-app confirmation dialog, and on success revoke every active
  session for that account and redirect to `/login`.

### Routing and navigation contract

Top-level routes exist and are server-protected: `/login`, `/home`,
`/schedule`, `/calendar`, `/timesheets`, `/team` (news + messages),
`/payroll` (manager pay runs/settings; employee payslips), `/staff` (manager
directory), `/pay-categories` (manager-only pay categories and mass employee
assignment), `/profile` (employee self-service), `/settings` (manager business/
pay settings), plus `/manifest.webmanifest`/manifest route, `/sw.js`, icons,
and auth/payroll/timesheet/export APIs. `/` redirects to `/home` when signed in
or `/login` otherwise. Mobile navigation exposes Home, Team, Schedule and
Timesheets plus access to profile/leave/availability/payroll as role allows;
managers additionally have Pay Categories links in the desktop primary nav and
manager mobile account drawer/menu.

### Payroll rules (exact defaults)

- Money in integer cents; time in integer minutes; timestamps stored in UTC
  and rendered/classified in `Australia/Sydney`.
- Payable minutes = `(endAt - startAt)` minutes minus `breakMinutes`; must be
  > 0. Payable time is allocated sequentially from local start across local
  midnights into segments (break deducted before allocation).
- Day type priority: configured public holiday date > Saturday > Sunday >
  weekday. Default multipliers: weekday 1.0, Saturday 1.25, Sunday 1.5,
  public holiday 2.5. Daily overtime threshold default 480 minutes; overtime
  multiplier default 1.5 applied on top of the day multiplier. Superannuation
  default 12% of ordinary-time earnings (ordinary components only, excluding
  overtime and manual allowances).
- Rounding: each earnings component rounded to nearest cent using integer-safe
  rounding (half up for non-negative values); totals sum rounded components.
- PAYG estimate: periodDays = inclusive calendar days from period start to end;
  annualised = taxableGrossCents × 365 / periodDays; annual tax from resident
  brackets (nil to $18,200; 16% of excess over $18,200 to $45,000; $4,288 +
  30% of excess over $45,000 to $135,000; $31,288 + 37% of excess over
  $135,000 to $190,000; $51,638 + 45% of excess over $190,000) plus 2%
  Medicare levy on annualised taxable gross; de-annualised = × periodDays /
  365; rounded to cents. Clearly labelled "PAYG withholding estimate only —
  not ATO-certified".
- Adjustments: allowance lines add to gross and taxable gross; deduction lines
  reduce net after tax and do not affect PAYG or super. Finalised pay runs
  snapshot computed values and included timesheets.
- Example golden checks: weekday 8h at $30.00 = $240.00 ordinary, $0.00
  overtime, super $28.80; weekday 9h at $30.00 = $240.00 + $45.00 overtime,
  super $28.80; Sunday 8h at $30.00 = $360.00; public holiday 8h at $30.00 =
  $600.00.
- Pay-category override (RYA-99, `ANSWERS.md` Q-017): staff assigned to a pay
  category use its fixed Normal/Sunday/Public-holiday hourly rates directly
  instead of the global day multipliers (Saturday uses Normal; global
  overtime threshold/multiplier still applies on top of the day's category
  rate; super/PAYG rules unchanged). Uncategorized staff keep the multiplier
  rules and golden checks above. Default categories: Casual `$33.05/$46.00/
  $72.00` (Normal/Sunday/Public holiday), Part-time(Employees) and
  Part-time(Managers) `$0.00/$0.00/$0.00`; category edits apply immediately to
  assigned staff, draft pay runs and schedule cost, while finalised payslips
  stay immutable snapshots.

### Timesheets and schedule rules

- Shift duration = end − start − unpaid break minutes; shifts up to 24h,
  cross-midnight allowed; shift save conflict check over interval overlap with
  non-deleted shifts of same employee; approved leave blocks; availability
  mismatches warn only.
- Leave balances stored in days (allow half days? integers only for simplicity:
  whole days inclusive from start to end; Annual/Sick deducted on approval,
  restored if approved leave is cancelled). Overlapping pending/approved leave
  for same employee rejected. Approved leave dates block shift assignment.
- Shifts can be open (unassigned) or assigned; employees request open shifts;
  manager assignment/approval fills the shift. Offers and swaps require active
  employees and published shifts; manager approval re-validates conflict rules
  and applies atomically.
- Timesheet statuses: `pending`, `approved`, `rejected`, plus included-in-pay-
  run marker (`pay_run_id`); approved entries in finalised pay run immutable.
- Clock session server time only; one active session per employee; active
  break auto-closed on clock out.

### Manager schedule: shift areas, cost and drag-and-drop (RYA-84)

- **Default shift areas and migration (AC-51):** the six fixed defaults above
  are seeded in order on fresh local reset and created by fresh production
  bootstrap; `migrations/006_phase12_schedule_areas.sql` upgrades existing
  databases by renaming the four legacy baseline areas in place (same ids,
  mapped colours) and inserting the two missing areas only when missing
  (skipping inserts on a completely empty schema), preserving any custom
  areas and all references. `provision:staff` baseline checks/manifest use the
  new baseline area names while retaining the exact 24-account RYA-78
  behaviour. All area selectors/bands read the live `areas` table ordered by
  id.
- **Area management (AC-52):** manager-only `POST /api/areas` adds
  (trim/lowercase-collision duplicate check returning 409, valid `#RRGGBB`,
  name ≤120); manager `GET /api/areas` adds the four usage counts;
  `DELETE /api/areas/{id}` deletes unused areas, returns 409 when referenced
  and no `replacementAreaId` is supplied, and with
  `?replacementAreaId=<existing-other-id>` atomically updates
  `employee_profiles.area_id`, `shifts.area_id`, `clock_sessions.area_id` and
  `timesheet_entries.area_id` to the replacement before deleting the area;
  invalid/same/missing replacement or deleting the last area fails atomically
  with no write. The manager Schedule page exposes inline Manage shift areas
  (add + delete/replacement dialogs with usage counts) and Settings → Areas
  uses the same replacement behavior and stays in sync.
- **Schedule cost (AC-53; AC-62 for RYA-99):** `GET /api/schedule` returns
  manager-only `costs` (`currency`, `dailyCents` for the seven dates,
  `weeklyCents`) computed as `Math.round(durationMinutes × hourlyRateCents /
  60)` per assigned shift (for category-assigned employees, using the
  category's Public-holiday/Sunday/Normal day rate as resolved in AC-62),
  summed per work date and across the week; draft + published assigned shifts
  included, open/unassigned excluded, location filter applied, employee
  search ignored, employee responses omit costs. Desktop shows each day's
  formatted cost in the day header (`day-cost`) and weekly total in the
  toolbar (`weekly-cost`); manager mobile shows selected-day
  `mobile-daily-cost` + `weekly-cost` in both day and week views; employees
  see no cost UI/data.
- **Drag-and-drop and fallback (AC-54):** desktop manager Schedule shows a
  left employee list of all active staff (`employee-list-item`, draggable,
  `data-employee-id`). HTML5 drag-and-drop targets existing open/unassigned
  shifts (assign immediately via existing open-shift assign/PATCH semantics),
  filled shifts (confirmation dialog naming current + incoming employee,
  shift date/time/area; no request until Confirm; Cancel/Escape no-op; same
  employee no-op; PATCH on confirm preserving other fields/status), and empty
  day/area cells (open Add shift dialog prefilled employee/date/area/location;
  no write until Save). Every shift on desktop and manager mobile day/week
  views also has a keyboard/touch-reachable Assign control opening an
  employee chooser with identical semantics (≥40px mobile target, visible
  focus, Escape closes, `role="alert"` errors, focus restored). Dropping
  elsewhere does nothing and drag-over is visually indicated.
- **Employee strip assigned hours (AC-56; RYA-95, `ANSWERS.md` Q-016):**
  desktop manager employee strip items show a counter right beside each
  active employee's name, computed for the viewed Monday–Sunday week from
  assigned draft+published shifts (paid start-to-end minus unpaid break) in
  the selected location scope, excluding open shifts/leave/unavailable; values
  round to the nearest 0.01 and render as `0.00 hrs`, `1.00 hrs`, etc.,
  updating live after schedule mutations/week/location changes.
- **Single baseline location (AC-57; RYA-95):** local seed, production
  bootstrap and `provision:staff` baseline use one `Digipark Sydney` location
  for all seeded/provisioned staff; migration `007_phase13_location.sql`
  consolidates legacy two-location databases preserving all references and
  custom locations; managers keep Settings → Locations add/edit/delete so new
  locations are easy to create and use.
- **Privacy/RBAC and regression:** all area mutations and schedule cost
  remain manager-only server-side; employee/unauthenticated responses stay
  401/403 as before; existing schedule CRUD/open-shift/offer/swap/mobile
  flows and test IDs remain intact.

### Pay categories and employee wage assignment (RYA-99)

- `pay_categories`: id, case-insensitively unique trimmed name (≤120),
  `normal_rate_cents`, `sunday_rate_cents`, `public_holiday_rate_cents`
  (non-negative integer cents), timestamps. `employee_profiles.pay_category_id`
  nullable FK; at most one category per employee. Seeded/bootstrapped defaults
  in order: `Casual` (3305/4600/7200), `Part-time(Employees)` (0/0/0),
  `Part-time(Managers)` (0/0/0). Existing migrated/provisioned staff remain
  unassigned with unchanged hourly rates. Migration 008 is forward-only,
  D1-compatible, inserts defaults only on an existing baseline, and inserts
  nothing on a fresh empty schema.
- Manager-only APIs under `/api/pay-categories`: list with assigned counts,
  create, update (Normal-rate edit atomically syncs assigned employees'
  `hourly_rate_cents`), `PUT /{id}/employees` exact-list mass assignment/
  unassignment/move (atomic, idempotent), and delete with optional
  `replacementCategoryId` or `unassignEmployees=true` (atomic, 409 when in use
  without a choice or when deleting the last category). Error shapes/status
  codes `400/401/403/404/409`; unknown fields rejected; parameterised SQL;
  no partial writes. Staff manager API adds `payCategoryId`/
  `payCategoryName`, keeps `hourlyRateCents` derived from category Normal
  rate, and rejects conflicting direct hourly-rate edits for assigned staff;
  `/api/profile` omits pay-category/rate fields.
- `/pay-categories` manager page: category list with formatted AUD rates
  (`$33.05/hr`, etc.) and counts; create/edit forms (including editing
  defaults); delete confirmation dialog with replacement select or explicit
  unassign; per-category employee checkbox checklist to mass assign/unassign;
  error `role="alert"`, success `role="status"`, persistence across reload;
  desktop manager nav + manager mobile drawer link; employee/unauth redirects;
  ≥40px mobile targets, keyboard/focus/Escape support, no horizontal overflow
  at 1280px or 390px. Staff page shows category name/derived Normal rate and
  disables direct hourly-rate editing for assigned staff.
- Calculations: assigned staff use category day rates in Schedule cost
  (Public holiday > Sunday > Normal, Saturday = Normal) and Payroll
  (ordinary = roundHalfUp(minutes × dayRate / 60); overtime uses global
  threshold/multiplier on top of day rate; super/PAYG unchanged); uncategorized
  staff keep existing multiplier behavior. Finalised payslips remain immutable;
  draft previews/current schedule loads reflect edited rates. Employee
  responses never expose costs, rates, or category data.

### Schedule workflow: Default Week Template, load/copy week, clone, draft pruning and publish safeguard (RYA-104)

- **Template persistence (AC-64):** `week_template_slots` is the single global
  Default Week Template store (one header-less set of slots; no named template
  versions). Each slot belongs to one area and stores start/end time, unpaid
  break and active weekdays; areas may have multiple slots. Seed/bootstrap and
  `migrations/009_phase15_week_shift_templates.sql` create the exact six
  defaults in AC-64 only on fresh baseline/existing baseline respectively,
  preserve custom data, and leave fresh empty schemas empty. Managers manage
  slots through manager-only `/api/week-template` CRUD and the Week template
  dialog (toolbar + Manage shift areas); employees never access template data.
- **Load default shifts (AC-65):** manager-only explicit
  `POST /api/schedule/load-defaults` expands active template weekdays for the
  viewed week and target location into unassigned `draft` shifts (`notes: ""`),
  skipping exact existing slots, in one atomic batch, returning
  created/skipped counts. No hooks run on week navigation/load; the action is
  only the toolbar/banner button. When `All locations` is selected the UI uses
  the first/default location. New unassigned drafts contribute zero cost and
  zero assigned hours.
- **Copy previous week (AC-65):** manager-only
  `POST /api/schedule/copy-week` copies previous-week shifts at the target
  location forward +7 days as drafts preserving area/location/time/break/notes,
  skipping exact target slots, in one atomic batch. `mode: "slots"` leaves all
  copies unassigned; `mode: "assigned"` keeps employees only when active, not
  on approved leave at target date, and free of hard overlap with existing or
  same-request copies, otherwise creates the draft unassigned with a structured
  reason reported in `unassigned`. UI dialog defaults to Slots only, offers
  Include assigned staff, confirms before any write, and summarizes results.
- **One-click clone (AC-66):** manager-only `POST /api/shifts/{id}/clone`
  always creates an exact same-date field copy with `employeeId: null`,
  `status: "draft"` (no conflict error/notification); existing `/duplicate`
  behavior stays untouched. Every desktop and manager-mobile shift card has a
  one-click Copy action; the copy appears as an unassigned draft empty slot in
  the same cell.
- **Empty-slot cards and fast pruning (AC-67):** unassigned drafts use a
  lighter/dashed empty-slot card style and `data-empty-slot="true"` plus an
  empty-slot badge while retaining existing Open text/data attributes. Manager
  schedule responses include `hasLinkedTimesheets`; draft cards with no linked
  timesheet expose one-click Delete calling existing `DELETE /api/shifts/{id}`
  (no confirmation, errors in `role="alert"`); published cards keep the
  Edit-dialog delete flow and linked-timesheet protection. Action rows remain
  compact/no-wrap on desktop; manager mobile uses >=40px targets and has no
  horizontal overflow at 390px; all actions have tooltips, aria-labels,
  keyboard activation and focus-visible styles. Clicking desktop card body or
  Edit opens the Edit dialog.
- **Publish-all safeguard (AC-68):** `POST /api/shifts/publish-all` supports
  `mode` `"assigned"` (default/safe when omitted), `"assigned_and_delete_unassigned"`
  and `"all"`, all atomic and validated all-or-nothing with counts in the
  response. UI publishes immediately only when the scope has no unassigned
  drafts; otherwise an accessible dialog shows assigned/unassigned counts and
  three radio options defaulting to Publish assigned shifts only, with
  Cancel/Escape no-op. Unassigned published drafts in `"all"` become Open
  shifts via existing semantics; notifications only for assigned employees.
- **Security/compatibility/regression:** all new routes are manager-only
  server-side (401/403 JSON `{ error }`), parameterised SQL, async SQL +
  `batch()` atomic writes, D1-compatible forward-only migration 009, no
  Node-only modules on the Worker path; new mutation endpoints are not cached
  or queued by the service worker and offline failures show `role="alert"`
  without replay. Existing desktop drag-and-drop assignment, overwrite
  confirm, Assign fallback, hours/cost counters, dialog/publish/delete flows
  and cumulative AC-1–AC-63 tests remain green (superseded assertions updated
  without weakening/skipping).

### Messaging and news

- Company channels visible to all active users; seeded `Team` channel; manager
  can create channels; DMs 1:1 between any two active users; unread counts per
  user per conversation tracked via read markers; text messages persist with
  author/timestamp; conversation list filters All/Unread/Direct/Channels.
- News posts manager-authored (title/body) with author/timestamp, newest first;
  seeded welcome post.

### UI, PWA and accessibility

- Design tokens from `deputy_extract_taste` (see ANSWERS Q-007): desktop and
  mobile breakpoints share one responsive app; fonts self-hosted
  (`@fontsource/inter`, `@fontsource/roboto`) so offline works without external
  requests.
- Mobile floating pill nav fixed above content with sufficient bottom padding;
  desktop top bar 64px; consistent focus-visible rings; dialogs close on Escape
  and focus trap/restore; reduced-motion honored.
- Manager mobile (≤767px) uses the employee Deputy mobile design system
  (tokens, top app bar, account drawer, four-tab pill nav, Preferences/dark
  theme/festive overlays) across all manager routes; desktop manager (≥768px)
  keeps the existing desktop design. Manager mobile Home uses the simplified
  employee clock card; manager capabilities (dashboard stats/links, roster
  editing, timesheet review, team authoring, payroll, staff, settings, leave
  review) remain available and accessible at 390px.
- Service worker: precache app shell/manifest/icons; network-first GET cache
  for authenticated schedule and timesheet responses, offline fallback page
  when shell not cached, offline banner; no caching of mutation responses;
  clear/namespace user caches on logout/session change.

## Constraints

- Stack: Next.js (App Router) + TypeScript (strict) + Tailwind CSS + SQLite
  with server-side session auth and server actions/route handlers; Node 24/npm
  local development/tests use `node:sqlite` with a local file; Cloudflare
  deployment uses vinext (Next.js on Vite/Workers) with Cloudflare D1 bound as
  `DB` and no local-filesystem persistence. Local mode remains self-contained
  with no external services/keys; production Cloudflare resources and
  credentials are provisioned/scoped outside the repo.
- Test/gate commands (must exist by end of Phase 1, documented in `AGENTS.md`):
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gate`, `npm run test:e2e`, `npm run db:reset`.
- All user-facing facts and actions are server-authorized; never trust
  client-supplied user IDs/roles/prices for authorization or payroll.
- Never commit `.pipeline/`, generated SQLite DB files, `node_modules`, build
  output, secrets or source reference images (`source.png`/`source.jpg` are
  already excluded by nested `.gitignore` files).
- Plan/branch discipline: Zone 1 documents are canonical; Zone 2 runs on one
  explicit phase branch per phase with Acceptance → Implement → Independent
  Verify and at most 3 fix rounds. Release actions remain gated by explicit
  Board approval except the Board-approved Phase 7 auto-deploy path: after an
  Independent Verifier PASS, the Factory Lead may push/merge the verified phase
  branch and let the approved GitHub Actions workflow deploy to Cloudflare;
  rollback and credential handling follow the deployment runbook.
