# Cloudflare Workers + D1 deployment runbook

This runbook covers hosting **harbourline** on Cloudflare Workers (Workers Free
plan) with D1, including first provisioning, clean production bootstrap,
auto-deploy through GitHub Actions, rollback, secret rotation and
troubleshooting. The local Next.js + `node:sqlite` development path remains
unchanged.

Production target values:

- Worker name: `digipark`
- D1 database: `harbourline`, bound to the Worker as `DB`
- Live URL template: `https://digipark.<workers-subdomain>.workers.dev`
  (replace `<workers-subdomain>` with the account's `workers.dev` subdomain;
  confirm the exact URL after Cloudflare account connection)
- CI/CD workflow: `.github/workflows/deploy.yml`

## Prerequisites

- Cloudflare account connected to the project (Workers Free plan is sufficient;
  D1 Free includes up to 500 MB storage and a 7-day recovery/backups window).
- A fresh D1 database named `harbourline` in that account.
- GitHub repository access to configure Actions secrets and variables.
- Local Node 24/npm for build, migration, bootstrap, provisioning and
  verification commands.
- Never commit Cloudflare API tokens, account IDs, bootstrap passwords, hashes
  or `.dev.vars`/`.env*` files.

## Initial Cloudflare provisioning (Factory Lead)

1. Connect or provision the Cloudflare account. On the Workers Free plan the
   account's workers.dev subdomain is assigned during connection; record it as
   `CLOUDFLARE_WORKERS_SUBDOMAIN` after confirming the exact subdomain.
2. Create the fresh production D1 database:

   ```bash
   npx cf d1 create harbourline
   ```

   Confirm it is bound to the Worker as `DB`. `cloudflare.config.ts` declares
   `name: "digipark"`, binding `DB: bindings.d1({ name: "harbourline" })` and
   does not commit a database UUID; Cloudflare/provisioning resolves the
   database by name and the account ID from `CLOUDFLARE_ACCOUNT_ID`.
3. Create a least-privilege Cloudflare API token with only:
   - `Workers Scripts:Edit`
   - `D1:Edit`
   - `Account Settings:Read`

   Store the token and account ID as GitHub Actions repository secrets named
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Store the workers.dev
   subdomain (without `https://` or `.workers.dev`) as the repository variable
   `CLOUDFLARE_WORKERS_SUBDOMAIN`. Never put these values in the repo, workflow
   files, comments, logs or PR descriptions.
4. Apply the production schema to remote D1 (idempotent, forward-only, never
   seeds demo data):

   ```bash
   CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<account> \
     npm run db:migrate:remote
   ```

   The same command can be exercised locally against local D1 state with
   `npm run db:migrate:local`.

## Production manager bootstrap

Production has a fresh database with exactly one private manager account and
no demo data. Production never runs `db:reset`, never runs the demo seed, and
never contains `demo1234` demo accounts. The `/login` page renders the local
demo credentials hint only outside production builds (`NODE_ENV !==
"production"`); production `/login` HTML never advertises demo accounts or the
demo password.

Run the one-time bootstrap with `BOOTSTRAP_MANAGER_EMAIL` plus exactly one of
`BOOTSTRAP_MANAGER_PASSWORD` (plaintext, at least 8 characters) or
`BOOTSTRAP_MANAGER_PASSWORD_HASH` (precomputed scrypt hash matching
`scrypt$<32 hex>$<128 hex>`), and optionally profile overrides
`BOOTSTRAP_MANAGER_FIRST_NAME`, `BOOTSTRAP_MANAGER_LAST_NAME`,
`BOOTSTRAP_MANAGER_PREFERRED_NAME`, `BOOTSTRAP_MANAGER_PHONE`. The password is
stored only as a salted scrypt hash; the CLI never prints the password or hash.

Local D1 dry-run against an isolated state directory:

```bash
HARBOURLINE_WORKER_STATE_DIR=.tmp/worker-state \
BOOTSTRAP_MANAGER_EMAIL=<manager email> \
BOOTSTRAP_MANAGER_PASSWORD='<strong password>' \
  npm run bootstrap:manager -- --local
```

Remote production bootstrap:

```bash
CLOUDFLARE_API_TOKEN=<token> CLOUDFLARE_ACCOUNT_ID=<account> \
BOOTSTRAP_MANAGER_EMAIL=<manager email> \
BOOTSTRAP_MANAGER_PASSWORD='<strong password>' \
  npm run bootstrap:manager -- --remote
```

Bootstrap behaviour and refusal rules:

- Missing/blank/invalid email, missing or short password, both password and
  hash supplied, or an invalid hash are rejected before any write.
- The bootstrap refuses a second run and refuses an existing manager or an
  existing user with the same email; it leaves existing rows untouched.
- It creates only the single-business baseline (`Kestrel Pavilion`), one
  baseline location `Digipark Sydney` (id 1, `1 Harbour Esplanade`, `NSW`), the
  six areas in seed order, the one manager user/employee profile attached to
  location 1, and the migration-provided payroll/leave baseline — never demo
  staff, messages, channels or shifts.
- After creation, verify the manager can sign in and that `/api/staff` shows
  only that account.

For remote bootstrap inputs prefer a precomputed scrypt hash generated in a
secure environment rather than placing a plaintext password on a command line
or in shell history. Supply secrets from a secure vault/CI secret or Paperclip
secure storage; never write them into files in the repository.

## One-time 24-account production provisioning (Phase 11)

After the production baseline exists with exactly `manager01@digipark.com.au`
(manager) and `ryan@digipark.com.au` (employee) on the migrated Kestrel
Pavilion business, single `Digipark Sydney` baseline location and six areas,
run the deterministic provisioning CLI once
to create the Board-approved 24 named `@digipark.com.au` staff accounts (5
managers, 19 employees). Provisioning is a one-time operation: a second run or
re-run, a conflicting pre-existing target email, or any baseline drift is
refused with zero row changes.

Local D1 dry-run against isolated state:

```bash
HARBOURLINE_WORKER_STATE_DIR=.tmp/worker-state \
  npm run provision:staff -- --local
```

One-time remote production provisioning (credentials supplied only via the
environment):

```bash
CLOUDFLARE_API_TOKEN=<least-privilege-token> \
CLOUDFLARE_ACCOUNT_ID=<account-id> \
  npm run provision:staff -- --remote
```

Provisioning rules:

- The module validates the Kestrel Pavilion baseline read-only before writing:
  the single baseline location `Digipark Sydney` (pre-existing custom locations
  are accepted and preserved), the six Phase 12 baseline areas
  `Manager/Supervisor`, `Retail`, `Birthday Party`,
  `Reception and 7D Cinema`, `Guest Experience` and `7D`, the exact
  `manager01@` manager employment baseline (profile area
  `Manager/Supervisor`) and the exact `ryan@` Ryan Liang casual
  `Reception and 7D Cinema` profile. A legacy two-location `Kestrel Pavilion` /
  `North Quay` baseline without `Digipark Sydney` is refused without any
  writes; conflicting target emails and any extra/missing/drifted rows are
  refused without changing any row. All 24 manifest accounts align to
  `Digipark Sydney` at `Manager/Supervisor` for the five managers and
  `Reception and 7D Cinema` for the 19 employees; no new credentials or
  secrets are required beyond the documented `Demo1234` onboarding exception.
- It repurposes `manager01@digipark.com.au` as `digipark@digipark.com.au`
  (DigiPark, keeping its existing employment fields), keeps
  `ryan@digipark.com.au` as RYAN with the existing profile, creates the other
  22 named accounts with split first/last names (single-word names get a
  blank last name), and sets each account's initial password to `Demo1234`
  with a distinct salted scrypt hash per account.
- All user/profile updates and inserts plus revocation of the existing
  managers' sessions run in one atomic D1 batch; if any statement fails the
  whole batch rolls back with no partial changes. All 24 accounts end active
  and no pre-existing session remains unrevoked.
- Remote mode fails closed before any write if either `CLOUDFLARE_API_TOKEN`
  or `CLOUDFLARE_ACCOUNT_ID` is missing, naming both variables. The CLI never
  prints passwords, hashes, tokens or credentials; output is limited to the
  safe 24-account summary (emails, user ids, role counts). Never print, log or
  commit passwords, hashes, tokens, account IDs or credentials; compare with
  the second-run refusal after deployment and rotate any onboarding password
  via the authenticated `/profile` flow.

**Board-approved `Demo1234` exception:** the exact 24 named `@digipark.com.au`
accounts use the Board-approved `Demo1234` onboarding password (capital D) as
a one-time exception. Production never runs `db:reset`, never runs the demo
seed, and production never contains demo accounts or lowercase `demo1234`
credentials. The lowercase `demo1234` password is only for local seeded demo
accounts and must never appear in production D1; the only production password
exception is the Board-approved `Demo1234` onboarding password for the 24
named accounts, which staff should change via **Profile**.

## First deploy and auto-deploy policy

1. Run the local verification gates before releasing:

   ```bash
   npm run db:reset
   npm run gate
   npm run test:e2e
   npm run build:worker
   npm test
   ```

2. Initial deploy (or manual re-run) is performed through GitHub Actions:
   - Push the verified commit to `main` after the Independent Verifier PASS
     (the release policy is: auto-deploy only after verifier PASS).
   - Or trigger the workflow manually with `workflow_dispatch` from the
     Actions tab/CLI when approved.
3. `.github/workflows/deploy.yml` runs:
   - `gate`: `npm ci` then `npm run gate` (fail closed).
   - `deploy` (needs `gate`): `npm ci`; `npm run db:migrate:remote`;
     `npm run build:worker`; `npx @vinext/cloudflare deploy --skip-build`
     (Worker `digipark`); `npm run smoke:live` against
     `https://digipark.${{ vars.CLOUDFLARE_WORKERS_SUBDOMAIN }}.workers.dev`.
4. The live smoke check (`npm run smoke:live`) fails closed if `/api/health`
   is not HTTP 200 with exact JSON `{ "status": "ok", "database": "ok" }`, or
   if `/login` is not HTTP 200 HTML containing `harbourline` (redirects are not
   followed), or on network/parse errors. It never prints credentials. Fresh
   Worker deployments can briefly return 404/5xx/network errors while Cloudflare
   propagates; those transient responses are retried until a bounded window
   expires (`SMOKE_LIVE_TIMEOUT_MS`, default 60000 ms; `SMOKE_LIVE_INTERVAL_MS`,
   default 2000 ms; per-attempt request timeout `SMOKE_LIVE_REQUEST_TIMEOUT_MS`,
   default 10000 ms). Non-transient failures such as redirects or wrong health
   JSON fail immediately, and the error reports the final HTTP status.
5. After deployment, record the exact live URL
   (`https://digipark.<workers-subdomain>.workers.dev`) and confirm with the
   read-only live verification / live smoke checks (no new secrets or
   credentials are needed beyond the existing Worker login and Cloudflare env):
   - `/api/health` returns exact health JSON with no secrets/stack traces.
   - `/login`, `/manifest.webmanifest`, `/sw.js` and PWA icons load.
   - Unauthenticated protected routes redirect/401; the private manager can
     sign in; authenticated writes persist in D1 across requests.
   - Read-only production D1 verification after migration 007 shows exactly
     one `Digipark Sydney` location, all 24 profiles intact and zero orphaned
     location references across `employee_profiles`, `shifts`,
     `clock_sessions`, `timesheet_entries` and `shift_offers`.
   - Read-only live verification / `smoke:live` after migration 008 confirms
     the three default pay categories exist with exact rates (`Casual`
     3305/4600/7200, `Part-time(Employees)` 0/0/0, `Part-time(Managers)`
     0/0/0), all 24 existing staff/profiles remain unassigned with unchanged
     hourly rates, and the Pay Categories desktop/mobile smoke works without
     new credentials or secrets.
   - A live smoke at 1280px confirms the desktop manager employee-strip
     assigned-hours counter follows the viewed week, draft+published assigned
     shifts and location filter; adding and deleting a temporary location in
     Settings -> Locations works and is cleaned up back to the single
     `Digipark Sydney` baseline.

## Local Worker preview and verification

No Cloudflare credentials are required for local Worker build/preview:

```bash
npm run build:worker
npm run db:migrate:local   # idempotent; local D1 state under .tmp/worker-state
# optional isolated state: HARBOURLINE_WORKER_STATE_DIR=/tmp/worker-state
npm run preview:worker     # http://localhost:3109
```

`preview:worker` serves the built Worker on port 3109 against local D1 state
(shared with `db:migrate:local` and `bootstrap:manager -- --local`). Stop it
with SIGTERM/SIGINT. The E2E suite remains on port 3107 and its own SQLite
database.

Other useful commands:

- `npm run db:migrate:local` — apply `migrations/*.sql` to local D1 state
  (no credentials, idempotent, no demo seed).
- `npm run db:migrate:remote` — apply the same migrations to remote D1
  `harbourline`; fails closed if credentials are missing or a migration fails.
- `npm run bootstrap:manager -- --local|--remote` — clean production manager
  bootstrap.
- `npm run provision:staff -- --local|--remote` — one-time atomic provisioning
  of the 24 named `@digipark.com.au` accounts on the Kestrel Pavilion baseline
  (remote fails closed without both Cloudflare env variables; never prints
  credentials, prints only the safe 24-account summary).
- `npm run gate` — lint, typecheck, Node tests and local Next.js build.
- `npm run build:worker` — credential-free vinext Cloudflare Worker build.
- `npm run smoke:live` — post-deploy live smoke check using `WORKER_URL`.

## Migrations policy and rollback

D1 migrations are **forward-only**: `migrations/001...` through `009...` are
the canonical schema and all additive migration files must sort after existing
ones. Never edit applied migrations in place or attempt destructive down
migrations on production. To repair a schema issue, add a new higher-numbered
migration, verify locally (`npm run db:migrate:local` twice must stay
idempotent), review it, and redeploy.

### Phase 15 migration 009 (`009_phase15_week_shift_templates.sql`)

`migrations/009_phase15_week_shift_templates.sql` applies through the approved
CI migration batch before deploying the Phase 15 Worker. It is D1-compatible
forward-only SQL with no transaction control, PRAGMA, VACUUM, ATTACH or
DETACH. It creates the `week_template_slots` table (`area_id` foreign key and
`idx_week_template_slots_area` index, non-negative integer break CHECK and
timestamps) and inserts the six default template slots only when an existing
baseline business row and the matching baseline area name exist:

- `Manager/Supervisor` `09:00`–`17:00`, 30-minute break, Mon–Fri;
- `Retail` `09:00`–`17:00`, 30-minute break, Mon–Sun;
- `Reception and 7D Cinema` `09:00`–`17:00`, 30-minute break, Mon–Sun;
- `Guest Experience` `09:00`–`17:00`, 30-minute break, Mon–Sun;
- `7D` `09:00`–`17:00`, 30-minute break, Mon–Sun;
- `Birthday Party` `10:00`–`16:00`, no break, Fri–Sun.

On a fresh **empty** database the migration creates schema only and inserts
zero rows (fresh local seed and fresh production bootstrap create exactly six
default template slots deterministically). Custom areas receive no seeded
slots and are preserved untouched; every existing area, staff, shift,
timesheet and other data row is preserved. Insert guards are duplicate-safe
and idempotent on re-application/re-run (an existing identical slot suppresses
its duplicate), and the split-statement D1 batch path produces the same state
as `db.exec`. Migration 009 needs **no new credentials or secrets**.

Live verification / live smoke after deploy remains read-only and checks that
`week_template_slots` exists with the six baseline defaults on the production
baseline, and that custom areas and existing data are unchanged; no new
secrets or bootstrap credentials are required.

Rollback for migration 009 is **forward-only**: there is no destructive down
migration or rollback of the applied schema. Roll back Worker code by
redeploying the previous Worker deployment/version (or reverting the bad commit
and redeploying after gate); migration 009 already applied stays applied. To
repair data or schema, add a new higher-numbered forward migration, verify it
locally with `npm run db:migrate:local` twice, and restore from D1 Time
Travel/backup within the 7-day Workers Free recovery window if required. Take
an explicit D1 export before risky maintenance. Do not run `db:reset` or the
demo seed in production.

### Phase 14 migration 008 (`008_phase14_pay_categories.sql`)

`migrations/008_phase14_pay_categories.sql` applies through the approved CI
migration batch before deploying the Phase 14 Worker. It is D1-compatible
forward-only SQL with no transaction control, PRAGMA or VACUUM. It creates the
`pay_categories` table with unique case-insensitive names, non-negative integer
Normal/Sunday/Public-holiday rates and timestamps; adds nullable
`employee_profiles.pay_category_id` referencing `pay_categories(id)` and an
index on that column; and inserts exactly three default categories only when a
baseline business row exists:

- `Casual` — Normal 3305 (`$33.05`), Sunday 4600, Public holiday 7200;
- `Part-time(Employees)` — 0/0/0;
- `Part-time(Managers)` — 0/0/0.

On a fresh **empty** database the migration creates schema only and inserts
zero category rows (fresh local seed and fresh production bootstrap create the
same three defaults deterministically). On an existing baseline, duplicate and
case-insensitive name guards preserve any pre-existing category and insert only
missing defaults; all existing staff/employees/profiles remain unassigned
(`pay_category_id` NULL) with every hourly rate unchanged, and all existing
business/location/area/shift/clock/timesheet data is preserved. Re-running the
guarded inserts is a safe no-op and the split-statement D1 batch produces the
same state as `db.exec`. Migration 008 needs **no new credentials or secrets**.

Fresh `bootstrap:manager` creates the business, Digipark Sydney location, six
areas, the private manager (unassigned, existing rate/leave unchanged) and the
same three default pay categories in the same atomic batch. Existing
`provision:staff` compatibility is preserved: the 24-account production
provisioning leaves all 24 provisioned/reused accounts unassigned with
manifest rates unchanged and the default categories untouched, retaining its
one-time refusal and atomic rollback behavior. Live verification / live smoke
after deploy includes read-only checks that the three defaults exist with exact
rates and that all 24 existing staff profiles remain unassigned with unchanged
hourly rates; no new credentials or secrets are required.

Rollback for migration 008 is **forward-only**: there is no destructive down
migration or rollback of the applied schema. Roll back Worker code by
redeploying the previous Worker deployment/version (or reverting the bad commit
and redeploying after gate); migration 008 already applied stays applied. To
repair data or schema, add a new higher-numbered forward migration, verify it
locally with `npm run db:migrate:local` twice, and restore from D1 Time
Travel/backup within the 7-day Workers Free recovery window if required. Take
an explicit D1 export before risky maintenance. Do not run `db:reset` or the
demo seed in production.

### Phase 13 migration 007 (`007_phase13_location.sql`)

`migrations/007_phase13_location.sql` is applied by the approved CI migration
step before deploying the Phase 13 Worker. It is pure forward-only SQL
(D1-compatible, no transaction control, PRAGMA or inserts) and consolidates
existing legacy two-location data to the single `Digipark Sydney` baseline:

- identifies the legacy primary `Kestrel Pavilion` (or an already
  `Digipark Sydney`) location and the legacy `North Quay` location by name;
- renames the primary baseline location **in place** to `Digipark Sydney`,
  preserving its id, address and state;
- moves all references from `North Quay` to the primary location across all
  five referencing tables: `employee_profiles.primary_location_id`,
  `shifts.location_id`, `clock_sessions.location_id`,
  `timesheet_entries.location_id` and `shift_offers.target_location_id`
  (other offer fields and employee targets are untouched);
- deletes the legacy `North Quay` row only after its references have moved;
- preserves every **custom location** (id, name, address, state) and all
  **custom area** rows untouched;
- inserts nothing on a fresh **empty** database, is a safe no-op on an
  already-migrated/already-consolidated database (`Digipark Sydney` already
  present and no `North Quay`), and is idempotent when re-applied;
- works both through raw `db.exec` and the split-statement D1 batch path, and
  needs **no new credentials or secrets**.

The fresh production bootstrap and `provision:staff` baseline are aligned to
the single `Digipark Sydney` location (`1 Harbour Esplanade`, `NSW`, id 1):
fresh bootstrap inserts the business `Kestrel Pavilion`, that one location and
the six areas with the private manager attached to location 1, and
`provision:staff` requires `Digipark Sydney`, attaches all 24 accounts to it
and refuses the legacy `Kestrel Pavilion`/`North Quay` baseline with zero
writes.

Rollback for migration 007 is **forward-only**: there is no destructive down
migration. Roll back Worker code by redeploying the previous Worker
deployment/version (or reverting the bad commit and redeploying after gate);
migration 007 already applied stays applied. If data repair is ever needed,
add a new higher-numbered forward migration, verify it locally with
`npm run db:migrate:local` twice, and restore from D1 Time Travel/backup within
the 7-day Workers Free recovery window if required. Take an explicit D1 export
before risky maintenance if the data matters.

### Phase 12 migration 006 (`006_phase12_schedule_areas.sql`)

`migrations/006_phase12_schedule_areas.sql` is applied by the approved CI
migration step before deploying the Phase 12 Worker. It upgrades existing
databases safely **in-place** while preserving every area id, all `area_id`
references in `employee_profiles`, `shifts`, `clock_sessions` and
`timesheet_entries`, and all **custom areas** (id, name and colour untouched):

- renames legacy baseline rows in place: `Floor Lead` ->
  `Manager/Supervisor` (`#40406d`), `Guest Desk` -> `Guest Experience`
  (`#1f77bc`), `Reception` -> `Reception and 7D Cinema` (`#108f6e`) and
  `Kitchen` -> `Retail` (`#ba4993`);
- appends `Birthday Party` (`#d97706`) and `7D` (`#7c3aed`) only when the
  `areas` table is non-empty and each name is absent, so re-applying the
  migration is idempotent;
- inserts nothing on a fresh **empty** database after migrations (safe and
  empty); fresh production `bootstrap:manager` creates the business, two
  locations and the six areas in seed order with the manager profile area
  `Manager/Supervisor` (`area_id = 1`);
- needs **no new credentials or secrets**; `provision:staff` preflight and
  manifest are aligned to the six baseline names (managers
  `Manager/Supervisor`, employees `Reception and 7D Cinema`) and its existing
  one-time/refusal/atomic behavior is unchanged. Do not run the demo seed or
  `db:reset` in production.

Rollback options:

- **Worker code rollback:** redeploy the previous Worker deployment/version
  from the Cloudflare dashboard/CLI (or revert the bad commit with
  `git revert <sha>`, push to `main` or run the deploy workflow via
  `workflow_dispatch`, and redeploy after gate passes). This restores the
  previous Worker code; migrations already applied stay applied because they
  are forward-only.
- **Data recovery:** Workers Free includes a 7-day recovery/backups window for
  D1. Use Cloudflare's D1 Time Travel/backup restore within that window if a
  migration damaged data; outside the window restore from any operational export
  you keep. Free plan D1 storage is limited to 500 MB, and workers.dev has no
  custom-domain/paid observability guarantees. Take an explicit D1 export
  before risky maintenance if the data matters.

## Secret rotation, rerun and emergency lockout

- **Rotate `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`:** create a new
  least-privilege token (`Workers Scripts:Edit`, `D1:Edit`, `Account
  Settings:Read`), update the GitHub Actions secrets, verify a deploy, then
  revoke the old token. Account IDs can be re-read from the Cloudflare
  dashboard; never commit either value.
- **Rotate the manager password:** the bootstrap CLI is one-time and refuses a
  second/existing manager, so use the authenticated manager password-change
  flow (`/api/profile/password`) or an explicitly approved secure reset.
  Prefer a password manager; rotate immediately if a bootstrap password was
  exposed and remove it from shell history/CI logs.
- **Rotate `BOOTSTRAP_MANAGER_PASSWORD_HASH` or rerun bootstrap after
  cleanup:** bootstrap refuses to run when any manager already exists. Only
  after a verified, approved full data reset/restore of a fresh D1 database
  should bootstrap be rerun to recreate the private manager. Never delete the
  only manager in a running production database without an approved recovery
  plan.
- **Emergency lockout handling:** if the manager account is locked out, use a
  secure out-of-band access procedure: inspect active/inactive sessions,
  restore D1 to the last good backup within the 7-day Workers Free window, or
  perform an approved full reset/re-bootstrap (migrations plus one-time
  bootstrap) from a secure environment. Do not disable auth/RBAC or run the
  demo seed in production. For suspected credential compromise, rotate the
  Cloudflare token, rotate the manager password, and revoke sessions/revoke
  the leaked credential in GitHub/Paperclip.

## Troubleshooting

- **`npm run build:worker` fails:** run `npm install`/`npm ci`, ensure Node 24,
  and inspect Vite/vinext output. The build must work offline without
  Cloudflare credentials; never add secrets to make it pass.
- **`db:migrate:remote` fails closed:** confirm `CLOUDFLARE_API_TOKEN` has
  `D1:Edit` and `CLOUDFLARE_ACCOUNT_ID` is present, and that the D1 database
  `harbourline` exists in that account. Migration errors are printed without
  secrets; fix forward with a new migration.
- **`bootstrap:manager` refuses:** inspect the error; it refuses missing/invalid
  env, an existing manager or an existing email by design. Check whether the
  database is already bootstrapped.
- **`provision:staff` refuses:** inspect the error; it refuses missing/partial
  Cloudflare env, a second run or re-run, conflicting target emails and drifted
  Kestrel Pavilion baseline rows with zero writes. Do not force or delete rows
  to bypass the baseline check; fix the baseline or use the approved recovery
  procedure, and never reset production with the demo seed.
- **Worker preview cannot start:** ensure `npm run build:worker` ran first and
  port 3109 is free (`WORKER_PREVIEW_PORT` overrides); clear or choose a fresh
  `HARBOURLINE_WORKER_STATE_DIR`.
- **`smoke:live` fails:** check the Worker is deployed, `WORKER_URL` uses the
  correct `digipark.<workers-subdomain>.workers.dev` host and the D1 binding
  `DB` is attached. A `503` health response means the Worker could not probe
  D1; check migrations/binding, not secrets in logs.
- **PWA assets missing:** confirm `public/` files are included by the Worker
  build and `/manifest.webmanifest` + `/sw.js` return 200 from the preview or
  live URL.
- **Local tests need no credentials:** if a test starts prompting for
  Cloudflare auth, unset `CLOUDFLARE_*`/`WRANGLER_*` env vars; local Worker
  preview and migrations run against local D1 state only.
