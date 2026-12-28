import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { cleanupDir, makeTempDir, openDb, repoPath, tableRows } from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runTsxCheck,
  stripSqlComments,
} from "./phase7-helpers.mjs";

// AC-57: migrations/007_phase13_location.sql is a D1-compatible forward-only
// migration that consolidates the legacy two-location baseline
// (Kestrel Pavilion id 1 + North Quay id 2) to a single Digipark Sydney
// location: every reference from North Quay is reassigned to the primary
// baseline location across employee_profiles.primary_location_id,
// shifts.location_id, clock_sessions.location_id, timesheet_entries.location_id
// and shift_offers.target_location_id; the primary location is renamed in place
// preserving id/address/state; legacy North Quay is deleted only after refs
// move; custom locations/areas are preserved untouched; fresh empty DBs get no
// inserted rows; already-consolidated DBs are safe no-ops; it applies via both
// db.exec and split-statement D1 batch, records no orphans and is idempotent.

const MIGRATION_FILE = "007_phase13_location.sql";

const MIGRATIONS_BEFORE_007 = [
  "001_phase1_foundation.sql",
  "002_phase2_rostering.sql",
  "003_phase3_timesheets.sql",
  "004_phase4_payroll.sql",
  "005_phase5_team.sql",
  "006_phase12_schedule_areas.sql",
];

function createDatabaseWithMigrations(dbPath, maxMigration) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const files = readdirSync(repoPath("migrations"))
      .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
      .filter((name) => Number(name.slice(0, 3)) <= maxMigration)
      .sort();
    if (maxMigration === 6) {
      assert.deepEqual(files, MIGRATIONS_BEFORE_007, "legacy fixture must be built from migrations 001..006 only");
    }
    for (const file of files) {
      db.exec(readFileSync(path.join(repoPath("migrations"), file), "utf8"));
    }
    db.exec("PRAGMA foreign_keys = ON;");
  } finally {
    db.close();
  }
}

function insertLegacyFixture(dbPath, { primaryAddress = "17 Legacy Esplanade", primaryState = "WA" } = {}) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-28T00:00:00.000Z";
    db.exec(`
      INSERT INTO business (id, name, timezone, currency, week_start)
        VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
      INSERT INTO locations (id, name, address, state)
        VALUES (1, 'Kestrel Pavilion', '${primaryAddress}', '${primaryState}');
      INSERT INTO locations (id, name, address, state)
        VALUES (2, 'North Quay', '8 North Quay', 'NSW');
      INSERT INTO locations (id, name, address, state)
        VALUES (3, 'Custom Venue', '9 Custom Rd', 'VIC');
      INSERT INTO areas (id, name, colour) VALUES (1, 'Manager/Supervisor', '#40406d');
      INSERT INTO areas (id, name, colour) VALUES (2, 'Retail', '#ba4993');
      INSERT INTO areas (id, name, colour) VALUES (3, 'Birthday Party', '#d97706');
      INSERT INTO areas (id, name, colour) VALUES (4, 'Reception and 7D Cinema', '#108f6e');
      INSERT INTO areas (id, name, colour) VALUES (5, 'Guest Experience', '#1f77bc');
      INSERT INTO areas (id, name, colour) VALUES (6, '7D', '#7c3aed');
      INSERT INTO areas (id, name, colour) VALUES (7, 'Custom Area', '#abcdef');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (1, 'manager@legacy.test', 'scrypt$legacy', 'manager', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (2, 'worker@legacy.test', 'scrypt$legacy', 'employee', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (3, 'custom@legacy.test', 'scrypt$legacy', 'employee', 1, '${now}', '${now}');
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (1, 'Legacy', 'Manager', 'Legacy', '', 'full-time', '2026-12-01', 1, 1, 4500, 20, 10);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (2, 'Legacy', 'Worker', 'Legacy', '', 'casual', '2026-12-01', 2, 3, 3000, 0, 0);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (3, 'Custom', 'Worker', 'Custom', '', 'casual', '2026-12-01', 3, 7, 3100, 0, 0);
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (1, 2, 1, 2, '2026-12-28', '09:00', '17:00', 30, 'primary shift', 'published', '${now}', '${now}');
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (2, 1, 2, 4, '2026-12-29', '10:00', '14:00', 0, 'north quay shift', 'draft', '${now}', '${now}');
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (3, 3, 3, 7, '2026-12-30', '11:00', '15:00', 0, 'custom shift', 'published', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (1, 2, 1, 1, 1, '${now}', '${now}', 'primary clock', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (2, 2, 2, 2, 4, '${now}', '${now}', 'north quay clock', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (1, 2, 1, 1, 1, '2026-12-28', '${now}', '${now}', 30, 450, 'primary timesheet', 'approved', 'clock', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (2, 1, 2, 2, 4, '2026-12-29', '${now}', '${now}', 0, 240, 'north quay timesheet', 'pending', 'clock', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (3, 3, 3, 3, 7, '2026-12-30', '${now}', '${now}', 0, 240, 'custom timesheet', 'pending', 'clock', '${now}', '${now}');
      INSERT INTO shift_offers
        (id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
         note, status, created_at, updated_at)
        VALUES (1, 2, 1, 'location', NULL, 2, 'north quay offer', 'pending', '${now}', '${now}');
      INSERT INTO shift_offers
        (id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
         note, status, created_at, updated_at)
        VALUES (2, 1, 2, 'location', NULL, 1, 'primary offer', 'pending', '${now}', '${now}');
      INSERT INTO shift_offers
        (id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
         note, status, created_at, updated_at)
        VALUES (3, 3, 3, 'employee', 2, NULL, 'employee offer', 'pending', '${now}', '${now}');
      INSERT INTO shift_offers
        (id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
         note, status, created_at, updated_at)
        VALUES (4, 2, 1, 'location', NULL, 3, 'custom location offer', 'pending', '${now}', '${now}');
    `);
  } finally {
    db.close();
  }
}

function insertConsolidatedFixture(dbPath) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-28T00:00:00.000Z";
    db.exec(`
      INSERT INTO business (id, name, timezone, currency, week_start)
        VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
      INSERT INTO locations (id, name, address, state)
        VALUES (1, 'Digipark Sydney', '11 Existing Esplanade', 'NSW');
      INSERT INTO locations (id, name, address, state)
        VALUES (2, 'Custom Venue', '9 Custom Rd', 'VIC');
      INSERT INTO areas (id, name, colour) VALUES (1, 'Manager/Supervisor', '#40406d');
      INSERT INTO areas (id, name, colour) VALUES (2, 'Custom Area', '#abcdef');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (1, 'manager@consolidated.test', 'scrypt$legacy', 'manager', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (2, 'worker@consolidated.test', 'scrypt$legacy', 'employee', 1, '${now}', '${now}');
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (1, 'Existing', 'Manager', 'Existing', '', 'full-time', '2026-12-01', 1, 1, 4500, 20, 10);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (2, 'Custom', 'Worker', 'Custom', '', 'casual', '2026-12-01', 2, 2, 3000, 0, 0);
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (1, 2, 2, 2, '2026-12-28', '09:00', '17:00', 30, 'custom shift', 'published', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (1, 2, 1, 2, 2, '${now}', '${now}', 'custom clock', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (1, 2, 1, 2, 2, '2026-12-28', '${now}', '${now}', 30, 450, 'custom timesheet', 'approved', 'clock', '${now}', '${now}');
      INSERT INTO shift_offers
        (id, shift_id, original_employee_id, target_type, target_employee_id, target_location_id,
         note, status, created_at, updated_at)
        VALUES (1, 1, 2, 'location', NULL, 2, 'custom offer', 'pending', '${now}', '${now}');
    `);
  } finally {
    db.close();
  }
}

function readReferences(db) {
  return {
    profiles: db
      .prepare("SELECT user_id, primary_location_id FROM employee_profiles ORDER BY user_id")
      .all()
      .map((row) => ({ user_id: Number(row.user_id), primary_location_id: Number(row.primary_location_id) })),
    shifts: db
      .prepare("SELECT id, location_id FROM shifts ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), location_id: Number(row.location_id) })),
    clockSessions: db
      .prepare("SELECT id, location_id FROM clock_sessions ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), location_id: Number(row.location_id) })),
    timesheetEntries: db
      .prepare("SELECT id, location_id FROM timesheet_entries ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), location_id: Number(row.location_id) })),
    shiftOffers: db
      .prepare(
        "SELECT id, target_type, target_employee_id, target_location_id FROM shift_offers ORDER BY id",
      )
      .all()
      .map((row) => ({
        id: Number(row.id),
        target_type: String(row.target_type),
        target_employee_id:
          row.target_employee_id === null ? null : Number(row.target_employee_id),
        target_location_id:
          row.target_location_id === null ? null : Number(row.target_location_id),
      })),
  };
}

function readLocations(db) {
  return db
    .prepare("SELECT id, name, address, state FROM locations ORDER BY id")
    .all()
    .map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      address: String(row.address),
      state: String(row.state),
    }));
}

function readAreas(db) {
  return db
    .prepare("SELECT id, name, colour FROM areas ORDER BY id")
    .all()
    .map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      colour: String(row.colour).toLowerCase(),
    }));
}

function assertNoOrphanLocationRefs(db) {
  const queries = [
    "SELECT COUNT(*) AS count FROM employee_profiles p LEFT JOIN locations l ON l.id = p.primary_location_id WHERE l.id IS NULL",
    "SELECT COUNT(*) AS count FROM shifts s LEFT JOIN locations l ON l.id = s.location_id WHERE l.id IS NULL",
    "SELECT COUNT(*) AS count FROM clock_sessions c LEFT JOIN locations l ON l.id = c.location_id WHERE l.id IS NULL",
    "SELECT COUNT(*) AS count FROM timesheet_entries t LEFT JOIN locations l ON l.id = t.location_id WHERE l.id IS NULL",
    "SELECT COUNT(*) AS count FROM shift_offers o LEFT JOIN locations l ON l.id = o.target_location_id WHERE o.target_location_id IS NOT NULL AND l.id IS NULL",
  ];
  for (const sql of queries) {
    assert.equal(Number(db.prepare(sql).get().count), 0, `orphaned location reference found: ${sql}`);
  }
  const fkIssues = db.prepare("PRAGMA foreign_key_check").all();
  assert.deepEqual(fkIssues, [], "migration 007 must preserve foreign-key integrity");
}

function assertLegacyUpgraded(dbPath) {
  const db = openDb(dbPath);
  try {
    assert.deepEqual(
      readLocations(db),
      [
        { id: 1, name: "Digipark Sydney", address: "17 Legacy Esplanade", state: "WA" },
        { id: 3, name: "Custom Venue", address: "9 Custom Rd", state: "VIC" },
      ],
      "legacy primary must be renamed in place preserving id/address/state, North Quay deleted, custom location preserved",
    );
    assert.deepEqual(
      readReferences(db),
      {
        profiles: [
          { user_id: 1, primary_location_id: 1 },
          { user_id: 2, primary_location_id: 1 },
          { user_id: 3, primary_location_id: 3 },
        ],
        shifts: [
          { id: 1, location_id: 1 },
          { id: 2, location_id: 1 },
          { id: 3, location_id: 3 },
        ],
        clockSessions: [
          { id: 1, location_id: 1 },
          { id: 2, location_id: 1 },
        ],
        timesheetEntries: [
          { id: 1, location_id: 1 },
          { id: 2, location_id: 1 },
          { id: 3, location_id: 3 },
        ],
        shiftOffers: [
          { id: 1, target_type: "location", target_employee_id: null, target_location_id: 1 },
          { id: 2, target_type: "location", target_employee_id: null, target_location_id: 1 },
          { id: 3, target_type: "employee", target_employee_id: 2, target_location_id: null },
          { id: 4, target_type: "location", target_employee_id: null, target_location_id: 3 },
        ],
      },
      "all five location-referencing tables must move North Quay refs to the primary location while preserving custom and non-location refs",
    );
    assert.deepEqual(
      readAreas(db),
      [
        { id: 1, name: "Manager/Supervisor", colour: "#40406d" },
        { id: 2, name: "Retail", colour: "#ba4993" },
        { id: 3, name: "Birthday Party", colour: "#d97706" },
        { id: 4, name: "Reception and 7D Cinema", colour: "#108f6e" },
        { id: 5, name: "Guest Experience", colour: "#1f77bc" },
        { id: 6, name: "7D", colour: "#7c3aed" },
        { id: 7, name: "Custom Area", colour: "#abcdef" },
      ],
      "custom and baseline areas must be preserved untouched",
    );
    assert.equal(tableRows(db, "employee_profiles").length, 3, "all profiles preserved");
    assert.equal(tableRows(db, "shifts").length, 3, "all shifts preserved");
    assert.equal(tableRows(db, "clock_sessions").length, 2, "all clock sessions preserved");
    assert.equal(tableRows(db, "timesheet_entries").length, 3, "all timesheet entries preserved");
    assert.equal(tableRows(db, "shift_offers").length, 4, "all shift offers preserved");
    assertNoOrphanLocationRefs(db);
  } finally {
    db.close();
  }
}

test("AC-57 migration 007 exists as D1-compatible forward-only SQL and consolidates legacy two-location DBs via db.exec", () => {
  assertRepoFile(
    `migrations/${MIGRATION_FILE}`,
    `Phase 13 requires D1-compatible migration migrations/${MIGRATION_FILE}`,
  );
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  assert.ok(sql.trim().length > 0, "migration 007 must not be empty");
  const body = stripSqlComments(sql);
  assert.doesNotMatch(
    body,
    /\b(BEGIN|COMMIT|ROLLBACK|VACUUM|ATTACH|DETACH|PRAGMA)\b/i,
    "migration 007 must be D1-compatible: no transaction control, PRAGMA, VACUUM or ATTACH",
  );
  assert.doesNotMatch(body, /\bINSERT\b/i, "migration 007 must insert no rows (fresh empty DBs stay empty)");
  assert.match(body, /\bUPDATE\s+locations\b/i, "migration 007 must rename the primary location in place");
  assert.match(body, /\bDELETE\s+FROM\s+locations\b/i, "migration 007 must delete the legacy North Quay row");
  for (const table of [
    "employee_profiles",
    "shifts",
    "clock_sessions",
    "timesheet_entries",
    "shift_offers",
  ]) {
    assert.ok(body.includes(table), `migration 007 must move references in ${table}`);
  }
  assert.ok(body.includes("North Quay"), "migration 007 must identify legacy North Quay");
  assert.ok(body.includes("Digipark Sydney"), "migration 007 must rename primary to Digipark Sydney");
  assert.ok(body.includes("Kestrel Pavilion"), "migration 007 must identify legacy primary baseline location");

  const dir = makeTempDir("harbourline-ac57-mig-exec-");
  try {
    const dbPath = path.join(dir, "legacy.sqlite");
    createDatabaseWithMigrations(dbPath, 6);
    insertLegacyFixture(dbPath);
    const db = openDb(dbPath);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec(sql);
    } finally {
      db.close();
    }
    assertLegacyUpgraded(dbPath);

    const reopen = openDb(dbPath);
    try {
      assert.deepEqual(
        readReferences(reopen),
        {
          profiles: [
            { user_id: 1, primary_location_id: 1 },
            { user_id: 2, primary_location_id: 1 },
            { user_id: 3, primary_location_id: 3 },
          ],
          shifts: [
            { id: 1, location_id: 1 },
            { id: 2, location_id: 1 },
            { id: 3, location_id: 3 },
          ],
          clockSessions: [
            { id: 1, location_id: 1 },
            { id: 2, location_id: 1 },
          ],
          timesheetEntries: [
            { id: 1, location_id: 1 },
            { id: 2, location_id: 1 },
            { id: 3, location_id: 3 },
          ],
          shiftOffers: [
            { id: 1, target_type: "location", target_employee_id: null, target_location_id: 1 },
            { id: 2, target_type: "location", target_employee_id: null, target_location_id: 1 },
            { id: 3, target_type: "employee", target_employee_id: 2, target_location_id: null },
            { id: 4, target_type: "location", target_employee_id: null, target_location_id: 3 },
          ],
        },
        "re-applying migration 007 must be a safe idempotent no-op",
      );
      reopen.exec(sql);
      assertLegacyUpgraded(dbPath);
    } finally {
      reopen.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-57 migration 007 applies via split-statement D1 batch with identical consolidated state", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 13 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac57-mig-batch-");
  try {
    const dbPath = path.join(dir, "legacy-batch.sqlite");
    createDatabaseWithMigrations(dbPath, 6);
    insertLegacyFixture(dbPath);
    const code = `
      import assert from "node:assert/strict";
      import { readFileSync } from "node:fs";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { splitSqlStatements } = await import("./src/lib/schema.ts");
      const sql = readFileSync(${JSON.stringify(`migrations/${MIGRATION_FILE}`)}, "utf8");
      const statements = splitSqlStatements(sql);
      assert.ok(statements.length >= 2, "migration 007 must split into multiple D1 statements");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      try {
        const results = await db.batch(statements.map((statement) => db.prepare(statement)));
        assert.equal(results.length, statements.length, "every split statement must execute in the batch");
      } finally {
        if (typeof db.close === "function") db.close();
      }
    `;
    runTsxCheck(code, {
      label: "AC-57 migration 007 split D1 batch",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
    assertLegacyUpgraded(dbPath);
  } finally {
    cleanupDir(dir);
  }
});

test("AC-57 migration 007 inserts nothing on a fresh empty schema and is a safe no-op on an already-consolidated DB", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 13 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac57-mig-fresh-");
  try {
    // Fresh DB built from migrations 001..006 with no rows: 007 inserts nothing.
    const freshPath = path.join(dir, "fresh-empty.sqlite");
    createDatabaseWithMigrations(freshPath, 6);
    const fresh = openDb(freshPath);
    try {
      assert.equal(tableRows(fresh, "locations").length, 0);
      assert.equal(tableRows(fresh, "areas").length, 0);
      fresh.exec("PRAGMA foreign_keys = ON;");
      fresh.exec(readRepoText(`migrations/${MIGRATION_FILE}`));
      assert.equal(tableRows(fresh, "locations").length, 0, "migration 007 must insert no locations on an empty schema");
      assert.equal(tableRows(fresh, "areas").length, 0, "migration 007 must not touch areas");
      fresh.exec(readRepoText(`migrations/${MIGRATION_FILE}`));
      assert.equal(tableRows(fresh, "locations").length, 0, "re-applying 007 on an empty schema must still insert nothing");
    } finally {
      fresh.close();
    }

    // Fresh migrated DB through all migrations including 007 records 007 and inserts nothing.
    const allPath = path.join(dir, "fresh-all.sqlite");
    createFreshMigratedDatabaseFile(allPath);
    const all = openDb(allPath);
    try {
      assert.equal(tableRows(all, "locations").length, 0, "fresh migrated DB must have 0 locations before seed/bootstrap");
      const names = tableRows(all, "migrations").map((row) => String(row.name));
      assert.ok(names.includes("007_phase13_location"), "fresh migration run must record 007_phase13_location");
    } finally {
      all.close();
    }

    // Already consolidated DB: Digipark Sydney + custom location/area/references stay untouched.
    const consolidatedPath = path.join(dir, "consolidated.sqlite");
    createDatabaseWithMigrations(consolidatedPath, 6);
    insertConsolidatedFixture(consolidatedPath);
    const before = openDb(consolidatedPath);
    let locationsBefore;
    let areasBefore;
    let refsBefore;
    try {
      locationsBefore = readLocations(before);
      areasBefore = readAreas(before);
      refsBefore = readReferences(before);
    } finally {
      before.close();
    }
    const db = openDb(consolidatedPath);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec(readRepoText(`migrations/${MIGRATION_FILE}`));
      assert.deepEqual(readLocations(db), locationsBefore, "already-consolidated locations must be unchanged");
      assert.deepEqual(readAreas(db), areasBefore, "areas must be unchanged");
      assert.deepEqual(readReferences(db), refsBefore, "already-consolidated references must be unchanged");
      assertNoOrphanLocationRefs(db);
      db.exec(readRepoText(`migrations/${MIGRATION_FILE}`));
      assert.deepEqual(readLocations(db), locationsBefore, "re-applying 007 on consolidated DB must be a no-op");
      assert.deepEqual(readReferences(db), refsBefore);
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
