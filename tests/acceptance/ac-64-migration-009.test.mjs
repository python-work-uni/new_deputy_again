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

// AC-64: migrations/009_phase15_week_shift_templates.sql is a D1-compatible
// forward-only migration that creates week_template_slots (auto-increment id,
// area_id FK -> areas(id), HH:MM start/end, non-negative break_minutes,
// canonical seven-character Monday-Sunday active_days with at least one '1',
// timestamps) plus idx_week_template_slots_area, and inserts the six default
// slots only when a baseline business row and the matching baseline area row
// exist, duplicate-guarded by exact slot identity. Fresh empty schemas insert
// zero rows; legacy 001-008 data (including custom areas/staff/shifts/
// timesheets/pay categories) is untouched; custom/non-baseline areas receive
// no slots; re-application is duplicate-safe; db.exec and split-statement D1
// batch produce identical state; no transaction/PRAGMA/VACUUM/ATTACH/DETACH.

const MIGRATION_FILE = "009_phase15_week_shift_templates.sql";
const MIGRATIONS_BEFORE_009 = [
  "001_phase1_foundation.sql",
  "002_phase2_rostering.sql",
  "003_phase3_timesheets.sql",
  "004_phase4_payroll.sql",
  "005_phase5_team.sql",
  "006_phase12_schedule_areas.sql",
  "007_phase13_location.sql",
  "008_phase14_pay_categories.sql",
];
const EXPECTED_DEFAULTS = [
  { area_name: "Manager/Supervisor", start_time: "09:00", end_time: "17:00", break_minutes: 30, active_days: "1111100" },
  { area_name: "Retail", start_time: "09:00", end_time: "17:00", break_minutes: 30, active_days: "1111111" },
  { area_name: "Birthday Party", start_time: "10:00", end_time: "16:00", break_minutes: 0, active_days: "0000111" },
  { area_name: "Reception and 7D Cinema", start_time: "09:00", end_time: "17:00", break_minutes: 30, active_days: "1111111" },
  { area_name: "Guest Experience", start_time: "09:00", end_time: "17:00", break_minutes: 30, active_days: "1111111" },
  { area_name: "7D", start_time: "09:00", end_time: "17:00", break_minutes: 30, active_days: "1111111" },
];

function migrationFilesUpTo(maxMigration) {
  return readdirSync(repoPath("migrations"))
    .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
    .filter((name) => Number(name.slice(0, 3)) <= maxMigration)
    .sort();
}

function createDatabaseUpTo(dbPath, maxMigration) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const files = migrationFilesUpTo(maxMigration);
    if (maxMigration === 8) {
      assert.deepEqual(files, MIGRATIONS_BEFORE_009, "legacy fixture must be built from migrations 001..008 only");
    }
    for (const file of files) {
      db.exec(readFileSync(path.join(repoPath("migrations"), file), "utf8"));
    }
  } finally {
    db.close();
  }
}

function insertLegacyFixture(dbPath) {
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-30T00:00:00.000Z";
    db.exec(`
      INSERT INTO business (id, name, timezone, currency, week_start)
        VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
      INSERT INTO locations (id, name, address, state)
        VALUES (1, 'Digipark Sydney', '1 Harbour Esplanade', 'NSW');
      INSERT INTO locations (id, name, address, state)
        VALUES (2, 'Legacy Custom Venue', '9 Custom Rd', 'VIC');
      INSERT INTO areas (id, name, colour) VALUES (1, 'Manager/Supervisor', '#40406d');
      INSERT INTO areas (id, name, colour) VALUES (2, 'Retail', '#ba4993');
      INSERT INTO areas (id, name, colour) VALUES (3, 'Birthday Party', '#d97706');
      INSERT INTO areas (id, name, colour) VALUES (4, 'Reception and 7D Cinema', '#108f6e');
      INSERT INTO areas (id, name, colour) VALUES (5, 'Guest Experience', '#1f77bc');
      INSERT INTO areas (id, name, colour) VALUES (6, '7D', '#7c3aed');
      INSERT INTO areas (id, name, colour) VALUES (7, 'Custom Area', '#abcdef');
      INSERT INTO pay_categories
        (id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at)
        VALUES (1, 'Legacy Category', 1111, 2222, 3333, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (1, 'manager@legacy.test', 'scrypt$legacy-manager', 'manager', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (2, 'worker@legacy.test', 'scrypt$legacy-worker', 'employee', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (3, 'custom@legacy.test', 'scrypt$legacy-custom', 'employee', 0, '${now}', '${now}');
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days, pay_category_id)
        VALUES (1, 'Legacy', 'Manager', 'Legacy', '0400 000 001', 'full-time', '2026-12-01', 1, 1, 4500, 20, 10, NULL);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days, pay_category_id)
        VALUES (2, 'Legacy', 'Worker', 'Legacy', '0400 000 002', 'casual', '2026-12-02', 2, 7, 3305, 0, 0, 1);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days, pay_category_id)
        VALUES (3, 'Custom', 'Worker', 'Custom', '', 'part-time', '2026-12-03', 1, 2, 2895, 12, 4, NULL);
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (1, 2, 2, 7, '2026-12-28', '09:00', '17:00', 30, 'legacy shift', 'published', '${now}', '${now}');
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (2, NULL, 1, 2, '2026-12-29', '10:00', '14:00', 0, 'legacy open draft', 'draft', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (1, 2, 1, 2, 7, '${now}', '${now}', '', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (1, 2, 1, 2, 7, '2026-12-28', '${now}', '${now}', 30, 450, '', 'approved', 'clock', '${now}', '${now}');
      INSERT INTO leave_requests
        (id, employee_id, type, start_date, end_date, reason, status, manager_note, decided_by, decided_at, created_at, updated_at)
        VALUES (1, 2, 'annual', '2027-01-04', '2027-01-05', 'legacy leave', 'approved', NULL, 1, '${now}', '${now}', '${now}');
    `);
  } finally {
    db.close();
  }
}

function readLegacyState(db) {
  return {
    business: db.prepare("SELECT id, name, timezone, currency, week_start FROM business ORDER BY id").all(),
    locations: db.prepare("SELECT id, name, address, state FROM locations ORDER BY id").all(),
    areas: db.prepare("SELECT id, name, colour FROM areas ORDER BY id").all(),
    users: db.prepare("SELECT id, email, role, active FROM users ORDER BY id").all(),
    profiles: db.prepare(
      `SELECT user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
              primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days, pay_category_id
         FROM employee_profiles ORDER BY user_id`,
    ).all(),
    shifts: db.prepare(
      "SELECT id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes, notes, status FROM shifts ORDER BY id",
    ).all(),
    clockSessions: db.prepare("SELECT id, employee_id, shift_id, location_id, area_id FROM clock_sessions ORDER BY id").all(),
    timesheets: db.prepare(
      "SELECT id, employee_id, shift_id, location_id, area_id, status, payable_minutes FROM timesheet_entries ORDER BY id",
    ).all(),
    leaveRequests: db.prepare(
      "SELECT id, employee_id, type, start_date, end_date, status FROM leave_requests ORDER BY id",
    ).all(),
    payCategories: db.prepare(
      "SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents FROM pay_categories ORDER BY id",
    ).all(),
  };
}

function readTemplateSlots(db) {
  return db
    .prepare(
      `SELECT w.id, w.area_id, a.name AS area_name, w.start_time, w.end_time, w.break_minutes,
              w.active_days, w.created_at, w.updated_at
         FROM week_template_slots w
         JOIN areas a ON a.id = w.area_id
        ORDER BY w.id`,
    )
    .all();
}

function assertSlotSchema(db) {
  const cols = db.prepare("PRAGMA table_info(week_template_slots)").all();
  assert.deepEqual(
    cols.map((col) => String(col.name)),
    ["id", "area_id", "start_time", "end_time", "break_minutes", "active_days", "created_at", "updated_at"],
    "week_template_slots must have the exact pinned columns/order (no location/employee/notes/status)",
  );
  const byName = new Map(cols.map((col) => [String(col.name), col]));
  assert.equal(Number(byName.get("id").pk), 1, "week_template_slots.id must be the primary key");
  for (const requiredNotNull of [
    "area_id",
    "start_time",
    "end_time",
    "break_minutes",
    "active_days",
    "created_at",
    "updated_at",
  ]) {
    assert.equal(Number(byName.get(requiredNotNull).notnull), 1, `week_template_slots.${requiredNotNull} must be NOT NULL`);
  }
  assert.equal(
    String(byName.get("break_minutes").dflt_value ?? ""),
    "0",
    "week_template_slots.break_minutes must default to 0",
  );
  const tableSql = String(
    db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'week_template_slots'").get()?.sql ?? "",
  );
  assert.match(
    tableSql,
    /CREATE TABLE\s+week_template_slots[\s\S]*\bid\s+INTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/i,
    "week_template_slots.id must be INTEGER PRIMARY KEY AUTOINCREMENT",
  );
  assert.match(tableSql, /\bbreak_minutes\s*>=\s*0\b/i, "week_template_slots.break_minutes must CHECK >= 0");
  assert.match(
    tableSql,
    /\bactive_days\b[\s\S]*\bCHECK\b[\s\S]*(?:length\s*\(\s*active_days\s*\)\s*=\s*7|GLOB|instr)/i,
    "week_template_slots.active_days must enforce the canonical seven-character bit string with at least one '1'",
  );
  const fks = db.prepare("PRAGMA foreign_key_list(week_template_slots)").all();
  assert.ok(
    fks.some(
      (fk) =>
        String(fk.from) === "area_id" &&
        String(fk.table) === "areas" &&
        String(fk.to) === "id",
    ),
    "week_template_slots.area_id must reference areas(id)",
  );
  const indexes = db.prepare("PRAGMA index_list(week_template_slots)").all();
  const areaIndex = indexes.find((index) => String(index.name) === "idx_week_template_slots_area");
  assert.ok(areaIndex, "week_template_slots must create idx_week_template_slots_area");
  const indexInfo = db.prepare("PRAGMA index_info(idx_week_template_slots_area)").all();
  assert.deepEqual(
    indexInfo.map((col) => String(col.name)),
    ["area_id"],
    "idx_week_template_slots_area must index week_template_slots(area_id)",
  );
}

function simplifyDefaults(rows) {
  return rows.map((row) => ({
    id: Number(row.id),
    area_id: Number(row.area_id),
    area_name: String(row.area_name),
    start_time: String(row.start_time),
    end_time: String(row.end_time),
    break_minutes: Number(row.break_minutes),
    active_days: String(row.active_days),
  }));
}

function assertSixDefaults(db) {
  const rows = readTemplateSlots(db);
  assert.equal(rows.length, 6, "migration 009 must insert exactly six default template slots on a baseline");
  assert.deepEqual(
    simplifyDefaults(rows),
    EXPECTED_DEFAULTS.map((slot, index) => ({
      id: index + 1,
      area_id: index + 1,
      ...slot,
    })),
    "six defaults must be pinned in order: Manager/Supervisor, Retail, Birthday Party, Reception and 7D Cinema, Guest Experience, 7D",
  );
  for (const row of rows) {
    assert.ok(String(row.created_at ?? "").trim().length > 0, "week_template_slots.created_at must be populated");
    assert.ok(String(row.updated_at ?? "").trim().length > 0, "week_template_slots.updated_at must be populated");
  }
}

function defaultInsertStatements(sql) {
  return stripSqlComments(sql)
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => /^INSERT\b/i.test(statement));
}

test("AC-64 migration 009 exists as D1-compatible forward-only SQL with exact schema/index/FK/constraints, six guarded defaults and unchanged legacy 001-008 data via db.exec", () => {
  assertRepoFile(
    `migrations/${MIGRATION_FILE}`,
    `Phase 15 requires D1-compatible migration migrations/${MIGRATION_FILE}`,
  );
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  assert.ok(sql.trim().length > 0, "migration 009 must not be empty");
  const body = stripSqlComments(sql);
  assert.doesNotMatch(
    body,
    /\b(BEGIN|COMMIT|ROLLBACK|VACUUM|ATTACH|DETACH|PRAGMA)\b/i,
    "migration 009 must be D1-compatible: no transaction control, PRAGMA, VACUUM, ATTACH or DETACH",
  );
  assert.match(
    body,
    /\bCREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+week_template_slots\b/i,
    "migration 009 must create week_template_slots",
  );
  assert.match(
    body,
    /\bCREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+idx_week_template_slots_area\b[^;]*week_template_slots\s*\(\s*area_id\s*\)/i,
    "migration 009 must create idx_week_template_slots_area on week_template_slots(area_id)",
  );
  assert.match(body, /REFERENCES\s+areas\s*\(\s*id\s*\)/i, "week_template_slots.area_id must reference areas(id)");

  const inserts = defaultInsertStatements(sql);
  assert.equal(inserts.length, 6, "migration 009 must contain exactly six default-slot INSERT statements");
  for (const statement of inserts) {
    assert.match(
      statement,
      /\bEXISTS\s*\(\s*SELECT\s+1\s+FROM\s+business\b/i,
      "every default slot insert must require a baseline business row",
    );
    assert.match(
      statement,
      /\bNOT\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+week_template_slots\b/i,
      "every default slot insert must be duplicate-guarded by exact slot identity",
    );
  }
  for (const slot of EXPECTED_DEFAULTS) {
    assert.ok(body.includes(slot.area_name), `migration 009 must include baseline area ${slot.area_name}`);
    assert.ok(body.includes(slot.start_time) && body.includes(slot.end_time), `migration 009 must pin ${slot.start_time}-${slot.end_time} for ${slot.area_name}`);
    assert.ok(body.includes(slot.active_days), `migration 009 must pin active_days ${slot.active_days} for ${slot.area_name}`);
  }

  const dir = makeTempDir("harbourline-ac64-mig-exec-");
  try {
    const dbPath = path.join(dir, "legacy.sqlite");
    createDatabaseUpTo(dbPath, 8);
    insertLegacyFixture(dbPath);
    const beforeDb = openDb(dbPath);
    let before;
    try {
      before = readLegacyState(beforeDb);
    } finally {
      beforeDb.close();
    }

    const db = openDb(dbPath);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      db.exec(sql);
      assertSlotSchema(db);
      assertSixDefaults(db);
      assert.deepEqual(
        readLegacyState(db),
        before,
        "migration 009 must preserve every legacy business/location/area/user/profile/shift/clock/timesheet/leave/pay-category row and field",
      );
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), [], "migration 009 must preserve foreign-key integrity");

      const customSlots = db.prepare("SELECT COUNT(*) AS count FROM week_template_slots WHERE area_id = 7").get();
      assert.equal(Number(customSlots.count), 0, "custom areas must receive no seeded template slots");

      const now = "2026-12-30T00:00:00.000Z";
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at) VALUES (2, '09:00', '17:00', -1, '1111111', ?, ?)",
            )
            .run(now, now),
        /check|constraint/i,
        "week_template_slots must reject negative break_minutes",
      );
      for (const invalidDays of ["111111", "2222222", "0000000"]) {
        assert.throws(
          () =>
            db
              .prepare(
                "INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at) VALUES (2, '18:00', '19:00', 0, ?, ?, ?)",
              )
              .run(invalidDays, now, now),
          /check|constraint/i,
          `week_template_slots must reject invalid active_days ${invalidDays}`,
        );
      }
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at) VALUES (999999, '18:00', '19:00', 0, '1111111', ?, ?)",
            )
            .run(now, now),
        /foreign key|constraint/i,
        "week_template_slots.area_id must reject unknown areas when foreign keys are enabled",
      );

      db.exec(sql);
      assert.equal(
        readTemplateSlots(db).length,
        6,
        "re-applying migration 009 (guarded inserts) must not duplicate any default slot",
      );
      assert.deepEqual(readLegacyState(db), before, "re-applying migration 009 must leave legacy data untouched");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-64 migration 009 inserts zero rows on fresh/empty/non-baseline databases, only matching defaults for partial baselines, preserves pre-existing identical slots and is duplicate-safe", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 15 requires migrations/${MIGRATION_FILE}`);
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  const inserts = defaultInsertStatements(sql);

  const dir = makeTempDir("harbourline-ac64-mig-guard-");
  try {
    // Fresh schema through 008 with no rows: applying 009 creates schema only.
    const freshPath = path.join(dir, "fresh-empty.sqlite");
    createDatabaseUpTo(freshPath, 8);
    const fresh = openDb(freshPath);
    try {
      fresh.exec("PRAGMA foreign_keys = ON;");
      fresh.exec(sql);
      assertSlotSchema(fresh);
      assert.equal(tableRows(fresh, "week_template_slots").length, 0, "migration 009 must insert zero defaults on a fresh empty schema");
      for (const statement of inserts) fresh.exec(statement);
      assert.equal(tableRows(fresh, "week_template_slots").length, 0, "re-running guarded inserts on an empty schema must still insert zero rows");
    } finally {
      fresh.close();
    }

    // Fresh all-migrations DB records 009 and stays empty before seed/bootstrap.
    const allPath = path.join(dir, "fresh-all.sqlite");
    createFreshMigratedDatabaseFile(allPath);
    const all = openDb(allPath);
    try {
      assert.ok(
        tableRows(all, "migrations").map((row) => String(row.name)).includes("009_phase15_week_shift_templates"),
        "fresh migration run must record 009_phase15_week_shift_templates",
      );
      assert.equal(tableRows(all, "week_template_slots").length, 0, "fresh migrated DB must have zero template slots before seed/bootstrap");
      assertSlotSchema(all);
    } finally {
      all.close();
    }

    // Baseline areas without a business row still insert zero defaults.
    const noBusinessPath = path.join(dir, "no-business.sqlite");
    createDatabaseUpTo(noBusinessPath, 8);
    const noBusiness = openDb(noBusinessPath);
    try {
      noBusiness.exec("PRAGMA foreign_keys = ON;");
      noBusiness.exec(`
        INSERT INTO areas (id, name, colour) VALUES (1, 'Manager/Supervisor', '#40406d');
        INSERT INTO areas (id, name, colour) VALUES (2, 'Retail', '#ba4993');
      `);
      noBusiness.exec(sql);
      assert.equal(tableRows(noBusiness, "week_template_slots").length, 0, "default slot inserts must require a baseline business row");
    } finally {
      noBusiness.close();
    }

    // Partial baseline (Retail + 7D + custom): only matching defaults inserted.
    const partialPath = path.join(dir, "partial.sqlite");
    createDatabaseUpTo(partialPath, 8);
    const partial = openDb(partialPath);
    try {
      partial.exec("PRAGMA foreign_keys = ON;");
      partial.exec(`
        INSERT INTO business (id, name, timezone, currency, week_start)
          VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
        INSERT INTO areas (id, name, colour) VALUES (1, 'Retail', '#ba4993');
        INSERT INTO areas (id, name, colour) VALUES (2, '7D', '#7c3aed');
        INSERT INTO areas (id, name, colour) VALUES (3, 'Custom Area', '#abcdef');
      `);
      partial.exec(sql);
      const rows = simplifyDefaults(readTemplateSlots(partial));
      assert.deepEqual(
        rows.map((row) => ({
          area_id: row.area_id,
          area_name: row.area_name,
          start_time: row.start_time,
          end_time: row.end_time,
          break_minutes: row.break_minutes,
          active_days: row.active_days,
        })),
        EXPECTED_DEFAULTS.filter((slot) => slot.area_name === "Retail" || slot.area_name === "7D").map((slot) => ({
          area_id: slot.area_name === "Retail" ? 1 : 2,
          ...slot,
        })),
        "partial baseline must receive only the defaults whose baseline area rows exist",
      );
    } finally {
      partial.close();
    }

    // Pre-existing identical + different-identity slots before 009: identical preserved/not duplicated, different identity does not suppress default.
    const customPath = path.join(dir, "pre-existing.sqlite");
    createDatabaseUpTo(customPath, 8);
    const custom = openDb(customPath);
    try {
      const now = "2026-12-30T00:00:00.000Z";
      custom.exec("PRAGMA foreign_keys = ON;");
      custom.exec(`
        INSERT INTO business (id, name, timezone, currency, week_start)
          VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
        INSERT INTO areas (id, name, colour) VALUES (1, 'Manager/Supervisor', '#40406d');
        INSERT INTO areas (id, name, colour) VALUES (2, 'Retail', '#ba4993');
        INSERT INTO areas (id, name, colour) VALUES (3, 'Birthday Party', '#d97706');
        INSERT INTO areas (id, name, colour) VALUES (4, 'Reception and 7D Cinema', '#108f6e');
        INSERT INTO areas (id, name, colour) VALUES (5, 'Guest Experience', '#1f77bc');
        INSERT INTO areas (id, name, colour) VALUES (6, '7D', '#7c3aed');
        CREATE TABLE week_template_slots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          area_id INTEGER NOT NULL REFERENCES areas(id),
          start_time TEXT NOT NULL,
          end_time TEXT NOT NULL,
          break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
          active_days TEXT NOT NULL CHECK (length(active_days) = 7 AND active_days NOT GLOB '*[^01]*' AND instr(active_days, '1') > 0),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO week_template_slots (id, area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
          VALUES (10, 1, '09:00', '17:00', 30, '1111100', '${now}', '${now}');
        INSERT INTO week_template_slots (id, area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
          VALUES (11, 2, '09:00', '17:00', 0, '1111111', '${now}', '${now}');
      `);
      custom.exec(sql);
      const rows = readTemplateSlots(custom);
      assert.equal(rows.length, 7, "identical pre-existing slot must be preserved and only missing defaults/different identity inserted");
      const managerRows = rows.filter((row) => Number(row.area_id) === 1);
      assert.equal(managerRows.length, 1, "identical pre-existing Manager/Supervisor slot must not be duplicated");
      assert.equal(Number(managerRows[0].id), 10, "pre-existing identical slot id must be preserved");
      const retailRows = rows.filter((row) => Number(row.area_id) === 2);
      assert.equal(retailRows.length, 2, "different-identity pre-existing Retail slot must not suppress the default Retail slot");
      assert.ok(retailRows.some((row) => Number(row.break_minutes) === 0 && Number(row.id) === 11));
      assert.ok(retailRows.some((row) => Number(row.break_minutes) === 30 && row.active_days === "1111111"));
      for (const statement of inserts) custom.exec(statement);
      assert.equal(readTemplateSlots(custom).length, 7, "re-applying guarded inserts must not duplicate or overwrite pre-existing slots");
    } finally {
      custom.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-64 migration 009 applies identically via split-statement D1 batch without forbidden SQL", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 15 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac64-mig-batch-");
  try {
    const execPath = path.join(dir, "exec.sqlite");
    const batchPath = path.join(dir, "batch.sqlite");
    createDatabaseUpTo(execPath, 8);
    createDatabaseUpTo(batchPath, 8);
    insertLegacyFixture(execPath);
    insertLegacyFixture(batchPath);

    const execDb = openDb(execPath);
    try {
      execDb.exec("PRAGMA foreign_keys = ON;");
      execDb.exec(readRepoText(`migrations/${MIGRATION_FILE}`));
    } finally {
      execDb.close();
    }

    const code = `
      import assert from "node:assert/strict";
      import { readFileSync } from "node:fs";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { splitSqlStatements } = await import("./src/lib/schema.ts");
      const sql = readFileSync(${JSON.stringify(`migrations/${MIGRATION_FILE}`)}, "utf8");
      const statements = splitSqlStatements(sql);
      assert.ok(statements.length >= 8, "migration 009 must split into table + index + six guarded inserts (>=8 statements)");
      assert.ok(statements.every((statement) => statement.trim().length > 0));
      const db = createNodeSqlDatabase(${JSON.stringify(batchPath)});
      try {
        const results = await db.batch(statements.map((statement) => db.prepare(statement)));
        assert.equal(results.length, statements.length, "every split statement must execute in the D1 batch");
      } finally {
        if (typeof db.close === "function") db.close();
      }
    `;
    runTsxCheck(code, {
      label: "AC-64 migration 009 split D1 batch",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });

    const execRead = openDb(execPath);
    const batchRead = openDb(batchPath);
    try {
      assertSlotSchema(batchRead);
      assertSixDefaults(batchRead);
      const simplify = (db) => ({
        legacy: readLegacyState(db),
        slots: simplifyDefaults(readTemplateSlots(db)),
      });
      assert.deepEqual(
        simplify(batchRead),
        simplify(execRead),
        "split-statement D1 batch must produce identical schema/data state to db.exec",
      );
    } finally {
      execRead.close();
      batchRead.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
