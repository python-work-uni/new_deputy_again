import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { columns, cleanupDir, makeTempDir, openDb, repoPath, tableRows } from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runTsxCheck,
  stripSqlComments,
} from "./phase7-helpers.mjs";

// AC-51: migrations/006_phase12_schedule_areas.sql upgrades legacy 4-area
// databases in place (preserving ids, mapped colours, custom areas and all
// references in employee_profiles/shifts/clock_sessions/timesheet_entries),
// inserts Birthday Party and 7D only when areas exist and names are absent,
// inserts nothing on an empty schema, and applies via both db.exec and the
// split-statement D1 batch path.

const MIGRATION_FILE = "006_phase12_schedule_areas.sql";

const EXPECTED_UPGRADED = {
  legacy: [
    { id: 1, name: "Manager/Supervisor", colour: "#40406d" },
    { id: 2, name: "Guest Experience", colour: "#1f77bc" },
    { id: 3, name: "Reception and 7D Cinema", colour: "#108f6e" },
    { id: 4, name: "Retail", colour: "#ba4993" },
  ],
  custom: { id: 5, name: "Custom Area", colour: "#abcdef" },
  added: [
    { name: "Birthday Party", colour: "#d97706" },
    { name: "7D", colour: "#7c3aed" },
  ],
};

const LEGACY_AREAS = ["Floor Lead", "Guest Desk", "Reception", "Kitchen"];

function createLegacyDatabaseFile(dbPath) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const files = readdirSync(repoPath("migrations"))
      .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name) && Number(name.slice(0, 3)) < 6)
      .sort();
    assert.deepEqual(
      files,
      [
        "001_phase1_foundation.sql",
        "002_phase2_rostering.sql",
        "003_phase3_timesheets.sql",
        "004_phase4_payroll.sql",
        "005_phase5_team.sql",
      ],
      "legacy fixture must be built from migrations 001..005 only",
    );
    for (const file of files) {
      db.exec(readFileSync(path.join(repoPath("migrations"), file), "utf8"));
    }
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-27T00:00:00.000Z";
    db.exec(`
      INSERT INTO business (id, name, timezone, currency, week_start)
        VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
      INSERT INTO locations (id, name, address, state)
        VALUES (1, 'Kestrel Pavilion', '1 Harbour Esplanade', 'NSW');
      INSERT INTO locations (id, name, address, state)
        VALUES (2, 'North Quay', '8 North Quay', 'NSW');
      INSERT INTO areas (id, name, colour) VALUES (1, 'Floor Lead', '#40406d');
      INSERT INTO areas (id, name, colour) VALUES (2, 'Guest Desk', '#1f77bc');
      INSERT INTO areas (id, name, colour) VALUES (3, 'Reception', '#108f6e');
      INSERT INTO areas (id, name, colour) VALUES (4, 'Kitchen', '#ba4993');
      INSERT INTO areas (id, name, colour) VALUES (5, 'Custom Area', '#abcdef');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (1, 'manager@legacy.test', 'scrypt$legacy', 'manager', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (2, 'worker@legacy.test', 'scrypt$legacy', 'employee', 1, '${now}', '${now}');
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (1, 'Legacy', 'Manager', 'Legacy', '', 'full-time', '2026-12-01', 1, 1, 4500, 20, 10);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (2, 'Legacy', 'Worker', 'Legacy', '', 'casual', '2026-12-01', 1, 3, 3000, 0, 0);
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (1, 2, 1, 2, '2026-12-28', '09:00', '17:00', 30, 'legacy shift', 'published', '${now}', '${now}');
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (2, 1, 2, 4, '2026-12-29', '10:00', '14:00', 0, 'legacy manager shift', 'draft', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (1, 2, 1, 1, 1, '${now}', '${now}', 'legacy clock', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (1, 2, 1, 1, 4, '2026-12-28', '${now}', '${now}', 30, 450, 'legacy timesheet', 'approved', 'clock', '${now}', '${now}');
    `);
  } finally {
    db.close();
  }
}

function referenceSnapshot(db) {
  return {
    profiles: db
      .prepare("SELECT user_id, area_id FROM employee_profiles ORDER BY user_id")
      .all()
      .map((row) => ({ user_id: Number(row.user_id), area_id: Number(row.area_id) })),
    shifts: db
      .prepare("SELECT id, area_id FROM shifts ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), area_id: Number(row.area_id) })),
    clockSessions: db
      .prepare("SELECT id, area_id FROM clock_sessions ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), area_id: Number(row.area_id) })),
    timesheetEntries: db
      .prepare("SELECT id, area_id FROM timesheet_entries ORDER BY id")
      .all()
      .map((row) => ({ id: Number(row.id), area_id: Number(row.area_id) })),
  };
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

function assertUpgradedAreas(areas) {
  for (const expected of EXPECTED_UPGRADED.legacy) {
    const row = areas.find((area) => area.id === expected.id);
    assert.ok(row, `legacy area id ${expected.id} must be preserved`);
    assert.equal(row.name, expected.name, `legacy area id ${expected.id} must be renamed in place`);
    assert.equal(row.colour, expected.colour, `legacy area id ${expected.id} must have mapped colour`);
  }
  const custom = areas.find((area) => area.id === EXPECTED_UPGRADED.custom.id);
  assert.ok(custom, "custom area id must be preserved");
  assert.equal(custom.name, EXPECTED_UPGRADED.custom.name, "custom area name must be preserved");
  assert.equal(custom.colour, EXPECTED_UPGRADED.custom.colour, "custom area colour must be preserved");
  for (const added of EXPECTED_UPGRADED.added) {
    const matches = areas.filter((area) => area.name === added.name);
    assert.equal(matches.length, 1, `migration must add exactly one ${added.name} area`);
    assert.equal(matches[0].colour, added.colour, `${added.name} colour`);
    assert.ok(matches[0].id > 5, `${added.name} must be inserted after existing area ids`);
  }
  assert.equal(areas.length, 7, "legacy DB with one custom area must end with seven areas");
  for (const legacy of LEGACY_AREAS) {
    assert.ok(!areas.some((area) => area.name === legacy), `legacy area name ${legacy} must be gone`);
  }
}

test("AC-51 migration 006 exists, is D1-compatible SQL and applies via db.exec preserving ids/references/custom areas", () => {
  assertRepoFile(
    `migrations/${MIGRATION_FILE}`,
    `Phase 12 requires D1-compatible migration migrations/${MIGRATION_FILE}`,
  );
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  assert.ok(sql.trim().length > 0, "migration 006 must not be empty");
  const body = stripSqlComments(sql);
  assert.doesNotMatch(
    body,
    /\b(BEGIN|COMMIT|ROLLBACK|VACUUM|ATTACH|DETACH|PRAGMA)\b/i,
    "migration 006 must be D1-compatible: no transaction control, PRAGMA, VACUUM or ATTACH",
  );
  assert.match(body, /\bUPDATE\s+areas\b/i, "migration 006 must rename legacy areas in place");
  assert.match(body, /\bINSERT\s+INTO\s+areas\b/i, "migration 006 must insert Birthday Party and 7D when missing");
  assert.match(body, /\bEXISTS\s*\(\s*SELECT\s+1\s+FROM\s+areas\s*\)/i, "migration 006 inserts must require a non-empty areas table");
  assert.match(body, /\bNOT\s+EXISTS\b/i, "migration 006 inserts must be guarded by NOT EXISTS by name");

  const dir = makeTempDir("harbourline-ac51-mig-exec-");
  try {
    const dbPath = path.join(dir, "legacy.sqlite");
    createLegacyDatabaseFile(dbPath);
    const before = openDb(dbPath);
    let refsBefore;
    try {
      refsBefore = referenceSnapshot(before);
    } finally {
      before.close();
    }

    const db = openDb(dbPath);
    try {
      db.exec(sql);
      assertUpgradedAreas(readAreas(db));
      assert.deepEqual(
        referenceSnapshot(db),
        refsBefore,
        "migration 006 must preserve all employee/shift/clock/timesheet area references",
      );
      // Re-applying the migration is safe and does not duplicate inserted areas.
      db.exec(sql);
      assertUpgradedAreas(readAreas(db));
      assert.deepEqual(referenceSnapshot(db), refsBefore, "re-applying migration 006 must not alter references");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-51 migration 006 applies via split-statement D1 batch with identical upgraded state", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 12 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac51-mig-batch-");
  try {
    const dbPath = path.join(dir, "legacy-batch.sqlite");
    createLegacyDatabaseFile(dbPath);
    const before = openDb(dbPath);
    let refsBefore;
    try {
      refsBefore = referenceSnapshot(before);
    } finally {
      before.close();
    }
    const code = `
      import assert from "node:assert/strict";
      import { readFileSync } from "node:fs";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { splitSqlStatements } = await import("./src/lib/schema.ts");
      const sql = readFileSync(${JSON.stringify(`migrations/${MIGRATION_FILE}`)}, "utf8");
      const statements = splitSqlStatements(sql);
      assert.ok(statements.length >= 2, "migration 006 must split into multiple D1 statements");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      try {
        const results = await db.batch(statements.map((statement) => db.prepare(statement)));
        assert.equal(results.length, statements.length, "every split statement must execute in the batch");
      } finally {
        if (typeof db.close === "function") db.close();
      }
    `;
    runTsxCheck(code, {
      label: "AC-51 migration 006 split D1 batch",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
    const db = openDb(dbPath);
    try {
      assertUpgradedAreas(readAreas(db));
      assert.deepEqual(referenceSnapshot(db), refsBefore, "split D1 batch must preserve every reference");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-51 migration 006 leaves a fresh empty schema with 0 areas and safely adds only missing defaults when areas exist", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 12 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac51-mig-fresh-");
  try {
    const freshPath = path.join(dir, "fresh.sqlite");
    createFreshMigratedDatabaseFile(freshPath);
    const fresh = openDb(freshPath);
    try {
      assert.equal(tableRows(fresh, "areas").length, 0, "fresh migrated empty DB must have 0 areas before seed/bootstrap");
      assert.equal(tableRows(fresh, "locations").length, 0, "fresh migrated empty DB must have 0 locations before seed/bootstrap (migration 007 inserts nothing)");
      const names = tableRows(fresh, "migrations").map((row) => String(row.name));
      assert.ok(names.includes("006_phase12_schedule_areas"), "fresh migration run must record 006_phase12_schedule_areas");
      assert.ok(names.includes("007_phase13_location"), "fresh migration run must record 007_phase13_location");
      const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
      fresh.exec(sql);
      assert.equal(tableRows(fresh, "areas").length, 0, "re-applying 006 on an empty areas table must insert nothing");
      fresh.prepare("INSERT INTO areas (id, name, colour) VALUES (10, ?, ?)").run("Legacy-free Custom", "#123456");
      fresh.exec(sql);
      const areas = readAreas(fresh);
      assert.deepEqual(
        areas.map((area) => ({ id: area.id, name: area.name, colour: area.colour })),
        [
          { id: 10, name: "Legacy-free Custom", colour: "#123456" },
          { id: 11, name: "Birthday Party", colour: "#d97706" },
          { id: 12, name: "7D", colour: "#7c3aed" },
        ],
        "custom-only non-empty areas table must keep custom area and add only the two missing defaults",
      );
    } finally {
      fresh.close();
    }
    // Confirm columns exist so the fixture assertions are not masking malformed schema.
    const schemaCheck = openDb(freshPath);
    try {
      for (const table of ["employee_profiles", "shifts", "clock_sessions", "timesheet_entries"]) {
        assert.ok(columns(schemaCheck, table).includes("area_id"), `${table} must have area_id`);
      }
    } finally {
      schemaCheck.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
