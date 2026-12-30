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

// AC-59: migrations/008_phase14_pay_categories.sql is a D1-compatible
// forward-only migration that creates pay_categories (trimmed/unique NOCASE
// name, non-negative integer Normal/Sunday/Public-holiday rates, timestamps),
// adds nullable employee_profiles.pay_category_id REFERENCES
// pay_categories(id) plus an index, and inserts the three default categories
// (Casual 3305/4600/7200, Part-time(Employees) 0/0/0,
// Part-time(Managers) 0/0/0) only when a baseline business row exists and the
// name is absent. Fresh empty schemas insert zero category rows; legacy
// staff/rates/roles/areas/locations stay unchanged with NULL category; the
// INSERT statements are duplicate-guarded; it applies identically via db.exec
// and the split-statement D1 batch path; no transaction control/PRAGMA/VACUUM/
// ATTACH/DETACH.

const MIGRATION_FILE = "008_phase14_pay_categories.sql";
const MIGRATIONS_BEFORE_008 = [
  "001_phase1_foundation.sql",
  "002_phase2_rostering.sql",
  "003_phase3_timesheets.sql",
  "004_phase4_payroll.sql",
  "005_phase5_team.sql",
  "006_phase12_schedule_areas.sql",
  "007_phase13_location.sql",
];
const EXPECTED_DEFAULTS = [
  { id: 1, name: "Casual", normal_rate_cents: 3305, sunday_rate_cents: 4600, public_holiday_rate_cents: 7200 },
  { id: 2, name: "Part-time(Employees)", normal_rate_cents: 0, sunday_rate_cents: 0, public_holiday_rate_cents: 0 },
  { id: 3, name: "Part-time(Managers)", normal_rate_cents: 0, sunday_rate_cents: 0, public_holiday_rate_cents: 0 },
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
    if (maxMigration === 7) {
      assert.deepEqual(files, MIGRATIONS_BEFORE_008, "legacy fixture must be built from migrations 001..007 only");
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
      INSERT INTO areas (id, name, colour) VALUES (3, 'Custom Area', '#abcdef');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (1, 'manager@legacy.test', 'scrypt$legacy-manager', 'manager', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (2, 'worker@legacy.test', 'scrypt$legacy-worker', 'employee', 1, '${now}', '${now}');
      INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at)
        VALUES (3, 'custom@legacy.test', 'scrypt$legacy-custom', 'employee', 0, '${now}', '${now}');
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (1, 'Legacy', 'Manager', 'Legacy', '0400 000 001', 'full-time', '2026-12-01', 1, 1, 4500, 20, 10);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (2, 'Legacy', 'Worker', 'Legacy', '0400 000 002', 'casual', '2026-12-02', 2, 3, 3305, 0, 0);
      INSERT INTO employee_profiles
        (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
        VALUES (3, 'Custom', 'Worker', 'Custom', '', 'part-time', '2026-12-03', 1, 2, 2895, 12, 4);
      INSERT INTO shifts
        (id, employee_id, location_id, area_id, work_date, start_time, end_time, break_minutes,
         notes, status, created_at, updated_at)
        VALUES (1, 2, 2, 3, '2026-12-28', '09:00', '17:00', 30, 'legacy shift', 'published', '${now}', '${now}');
      INSERT INTO clock_sessions
        (id, employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
        VALUES (1, 2, 1, 2, 3, '${now}', '${now}', '', '${now}', '${now}');
      INSERT INTO timesheet_entries
        (id, employee_id, shift_id, location_id, area_id, work_date, started_at, ended_at,
         break_minutes, payable_minutes, notes, status, source, created_at, updated_at)
        VALUES (1, 2, 1, 2, 3, '2026-12-28', '${now}', '${now}', 30, 450, '', 'approved', 'clock', '${now}', '${now}');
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
              primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
         FROM employee_profiles ORDER BY user_id`,
    ).all(),
    shifts: db.prepare("SELECT id, employee_id, location_id, area_id, work_date, status FROM shifts ORDER BY id").all(),
    clockSessions: db.prepare("SELECT id, employee_id, location_id, area_id FROM clock_sessions ORDER BY id").all(),
    timesheets: db.prepare("SELECT id, employee_id, location_id, area_id, status, payable_minutes FROM timesheet_entries ORDER BY id").all(),
  };
}

function readPayCategories(db) {
  return db
    .prepare(
      `SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents,
              created_at, updated_at
         FROM pay_categories ORDER BY id`,
    )
    .all();
}

function assertPayCategorySchema(db) {
  const cols = db.prepare("PRAGMA table_info(pay_categories)").all();
  const byName = new Map(cols.map((col) => [String(col.name), col]));
  for (const required of [
    "id",
    "name",
    "normal_rate_cents",
    "sunday_rate_cents",
    "public_holiday_rate_cents",
    "created_at",
    "updated_at",
  ]) {
    assert.ok(byName.has(required), `pay_categories must have column ${required}`);
  }
  assert.equal(Number(byName.get("id").pk), 1, "pay_categories.id must be the primary key");
  for (const requiredNotNull of [
    "name",
    "normal_rate_cents",
    "sunday_rate_cents",
    "public_holiday_rate_cents",
    "created_at",
    "updated_at",
  ]) {
    assert.equal(Number(byName.get(requiredNotNull).notnull), 1, `pay_categories.${requiredNotNull} must be NOT NULL`);
  }
  const tableSql = String(
    db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pay_categories'").get()?.sql ?? "",
  );
  assert.match(tableSql, /\bCOLLATE\s+NOCASE\b/i, "pay_categories.name must be COLLATE NOCASE");
  assert.match(tableSql, /\bUNIQUE\b/i, "pay_categories.name must be UNIQUE");
  assert.match(tableSql, /CREATE TABLE\s+pay_categories[\s\S]*\bid\s+INTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/i, "pay_categories.id must be INTEGER PRIMARY KEY AUTOINCREMENT");

  const profileCols = db.prepare("PRAGMA table_info(employee_profiles)").all();
  const categoryCol = profileCols.find((col) => String(col.name) === "pay_category_id");
  assert.ok(categoryCol, "employee_profiles must gain pay_category_id");
  assert.equal(Number(categoryCol.notnull), 0, "employee_profiles.pay_category_id must be nullable");
  const fks = db.prepare("PRAGMA foreign_key_list(employee_profiles)").all();
  assert.ok(
    fks.some(
      (fk) =>
        String(fk.from) === "pay_category_id" &&
        String(fk.table) === "pay_categories" &&
        String(fk.to) === "id",
    ),
    "employee_profiles.pay_category_id must reference pay_categories(id)",
  );
  const indexes = db.prepare("PRAGMA index_list(employee_profiles)").all();
  const hasCategoryIndex = indexes.some((index) => {
    const info = db.prepare(`PRAGMA index_info(${JSON.stringify(String(index.name))})`).all();
    return info.some((col) => String(col.name) === "pay_category_id");
  });
  assert.ok(hasCategoryIndex, "employee_profiles(pay_category_id) must be indexed");
}

function assertDefaults(db) {
  const rows = readPayCategories(db);
  assert.equal(rows.length, 3, "exactly three default pay categories must exist");
  assert.deepEqual(
    rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      normal_rate_cents: Number(row.normal_rate_cents),
      sunday_rate_cents: Number(row.sunday_rate_cents),
      public_holiday_rate_cents: Number(row.public_holiday_rate_cents),
    })),
    EXPECTED_DEFAULTS,
    "default pay categories must be Casual 3305/4600/7200, Part-time(Employees) 0/0/0, Part-time(Managers) 0/0/0 in id order",
  );
  for (const row of rows) {
    assert.ok(String(row.created_at ?? "").trim().length > 0, "pay_categories.created_at must be populated");
    assert.ok(String(row.updated_at ?? "").trim().length > 0, "pay_categories.updated_at must be populated");
  }
}

function assertLegacyProfilesUnassigned(db, expectedProfileCount = 3) {
  const rows = db.prepare("SELECT user_id, pay_category_id FROM employee_profiles ORDER BY user_id").all();
  assert.equal(rows.length, expectedProfileCount, "legacy profile row count must be preserved");
  assert.ok(rows.every((row) => row.pay_category_id === null), "migration 008 must leave every legacy staff profile unassigned (pay_category_id NULL)");
}

test("AC-59 migration 008 exists as D1-compatible forward-only SQL with exact schema, defaults and unchanged legacy data via db.exec", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 14 requires D1-compatible migration migrations/${MIGRATION_FILE}`);
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  assert.ok(sql.trim().length > 0, "migration 008 must not be empty");
  const body = stripSqlComments(sql);
  assert.doesNotMatch(
    body,
    /\b(BEGIN|COMMIT|ROLLBACK|VACUUM|ATTACH|DETACH|PRAGMA)\b/i,
    "migration 008 must be D1-compatible: no transaction control, PRAGMA, VACUUM, ATTACH or DETACH",
  );
  assert.match(body, /\bCREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+pay_categories\b/i, "migration 008 must create pay_categories");
  assert.match(body, /\bALTER\s+TABLE\s+employee_profiles\s+ADD\s+COLUMN\s+pay_category_id\b/i, "migration 008 must add nullable employee_profiles.pay_category_id");
  assert.match(body, /REFERENCES\s+pay_categories\s*\(\s*id\s*\)/i, "pay_category_id must reference pay_categories(id)");
  assert.match(body, /\bCREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\b[^;]*employee_profiles\s*\(\s*pay_category_id\s*\)/i, "migration 008 must index employee_profiles(pay_category_id)");
  assert.ok(body.includes("3305") && body.includes("4600") && body.includes("7200"), "migration 008 must pin Casual rates 3305/4600/7200");
  for (const name of ["Casual", "Part-time(Employees)", "Part-time(Managers)"]) {
    assert.ok(body.includes(name), `migration 008 must insert default category ${name}`);
  }
  assert.match(body, /\bEXISTS\s*\(\s*SELECT\s+1\s+FROM\s+business\b/i, "default category inserts must require a baseline business row");
  assert.match(body, /\bNOT\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+pay_categories\b/i, "default category inserts must be duplicate-guarded by name");

  const dir = makeTempDir("harbourline-ac59-mig-exec-");
  try {
    const dbPath = path.join(dir, "legacy.sqlite");
    createDatabaseUpTo(dbPath, 7);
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
      assertPayCategorySchema(db);
      assertDefaults(db);
      assertLegacyProfilesUnassigned(db);
      assert.deepEqual(readLegacyState(db), before, "migration 008 must preserve every legacy business/location/area/user/profile/shift/clock/timesheet row and rate");
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), [], "migration 008 must preserve foreign-key integrity");

      // Behavioural constraints: case-insensitive duplicate names and negative rates are rejected.
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO pay_categories (name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            )
            .run("casual", 1, 1, 1, "2026-12-30T00:00:00.000Z", "2026-12-30T00:00:00.000Z"),
        /unique|constraint/i,
        "pay_categories.name must reject case-insensitive duplicates",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO pay_categories (name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            )
            .run("Negative", -1, 0, 0, "2026-12-30T00:00:00.000Z", "2026-12-30T00:00:00.000Z"),
        /check|constraint/i,
        "pay_categories rates must reject negative values",
      );
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO employee_profiles (user_id, first_name, last_name, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, pay_category_id) VALUES (4, 'Ghost', 'User', 'casual', '2026-12-30', 1, 1, 0, 999999)",
            )
            .run(),
        /foreign key|constraint/i,
        "employee_profiles.pay_category_id must reject unknown category ids when foreign keys are enabled",
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 migration 008 guards duplicate default inserts, preserves pre-existing categories and inserts nothing on fresh empty schemas", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 14 requires migrations/${MIGRATION_FILE}`);
  const sql = readRepoText(`migrations/${MIGRATION_FILE}`);
  const body = stripSqlComments(sql);
  const insertStatements = body
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => /^INSERT\b/i.test(statement));
  assert.equal(insertStatements.length, 3, "migration 008 must contain exactly three default-category INSERT statements");

  const dir = makeTempDir("harbourline-ac59-mig-guard-");
  try {
    // Fresh schema through migration 007 with no rows: applying 008 creates schema only.
    const freshPath = path.join(dir, "fresh-empty.sqlite");
    createDatabaseUpTo(freshPath, 7);
    const fresh = openDb(freshPath);
    try {
      assert.equal(tableRows(fresh, "pay_categories").length, 0, "pay_categories must not exist before 008 on fresh schema (or be empty)");
    } catch {
      // Table is expected to be created by 008; pre-existing state is not asserted.
    }
    fresh.exec("PRAGMA foreign_keys = ON;");
    fresh.exec(sql);
    assertPayCategorySchema(fresh);
    assert.equal(tableRows(fresh, "pay_categories").length, 0, "migration 008 must insert zero default categories on a fresh empty schema");
    assert.equal(tableRows(fresh, "employee_profiles").length, 0, "migration 008 must not insert profiles");
    for (const statement of insertStatements) fresh.exec(statement);
    assert.equal(tableRows(fresh, "pay_categories").length, 0, "re-running default inserts on an empty schema must still insert zero rows");
    fresh.close();

    // All migrations on a fresh DB (recorded through createFreshMigratedDatabaseFile) inserts zero categories and records 008.
    const allPath = path.join(dir, "fresh-all.sqlite");
    createFreshMigratedDatabaseFile(allPath);
    const all = openDb(allPath);
    try {
      assert.equal(tableRows(all, "pay_categories").length, 0, "fresh migrated DB must have 0 pay categories before seed/bootstrap");
      assert.ok(
        tableRows(all, "migrations").map((row) => String(row.name)).includes("008_phase14_pay_categories"),
        "fresh migration run must record 008_phase14_pay_categories",
      );
      assertPayCategorySchema(all);
    } finally {
      all.close();
    }

    // Pre-existing custom Casual row + baseline business: only missing defaults inserted, existing row preserved, repeat inserts no-op.
    const customPath = path.join(dir, "pre-existing.sqlite");
    createDatabaseUpTo(customPath, 7);
    const custom = openDb(customPath);
    try {
      const now = "2026-12-30T00:00:00.000Z";
      custom.exec("PRAGMA foreign_keys = ON;");
      custom.exec(`
        INSERT INTO business (id, name, timezone, currency, week_start)
          VALUES (1, 'Kestrel Pavilion', 'Australia/Sydney', 'AUD', 'monday');
        CREATE TABLE pay_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL COLLATE NOCASE UNIQUE,
          normal_rate_cents INTEGER NOT NULL CHECK (normal_rate_cents >= 0),
          sunday_rate_cents INTEGER NOT NULL CHECK (sunday_rate_cents >= 0),
          public_holiday_rate_cents INTEGER NOT NULL CHECK (public_holiday_rate_cents >= 0),
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO pay_categories (id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at)
          VALUES (1, 'Casual', 9000, 9100, 9200, '${now}', '${now}');
      `);
      custom.exec(sql);
      assertPayCategorySchema(custom);
      const rows = readPayCategories(custom).map((row) => ({
        id: Number(row.id),
        name: String(row.name),
        normal_rate_cents: Number(row.normal_rate_cents),
        sunday_rate_cents: Number(row.sunday_rate_cents),
        public_holiday_rate_cents: Number(row.public_holiday_rate_cents),
      }));
      assert.deepEqual(
        rows,
        [
          { id: 1, name: "Casual", normal_rate_cents: 9000, sunday_rate_cents: 9100, public_holiday_rate_cents: 9200 },
          { id: 2, name: "Part-time(Employees)", normal_rate_cents: 0, sunday_rate_cents: 0, public_holiday_rate_cents: 0 },
          { id: 3, name: "Part-time(Managers)", normal_rate_cents: 0, sunday_rate_cents: 0, public_holiday_rate_cents: 0 },
        ],
        "existing pay category must be preserved while missing defaults are inserted once",
      );
      for (const statement of insertStatements) custom.exec(statement);
      assert.deepEqual(
        readPayCategories(custom).map((row) => ({ id: Number(row.id), name: String(row.name), normal: Number(row.normal_rate_cents) })),
        rows.map((row) => ({ id: row.id, name: row.name, normal: row.normal_rate_cents })),
        "re-applying the guarded INSERT statements must not duplicate or alter existing categories",
      );
    } finally {
      custom.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 migration 008 applies identically via split-statement D1 batch without forbidden SQL", () => {
  assertRepoFile(`migrations/${MIGRATION_FILE}`, `Phase 14 requires migrations/${MIGRATION_FILE}`);
  const dir = makeTempDir("harbourline-ac59-mig-batch-");
  try {
    const execPath = path.join(dir, "exec.sqlite");
    const batchPath = path.join(dir, "batch.sqlite");
    createDatabaseUpTo(execPath, 7);
    createDatabaseUpTo(batchPath, 7);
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
      assert.ok(statements.length >= 6, "migration 008 must split into table+column+index+three inserts (>=6 statements)");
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
      label: "AC-59 migration 008 split D1 batch",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });

    const execRead = openDb(execPath);
    const batchRead = openDb(batchPath);
    try {
      assertPayCategorySchema(batchRead);
      assertDefaults(batchRead);
      assertLegacyProfilesUnassigned(batchRead);
      const simplify = (db) => ({
        legacy: readLegacyState(db),
        categories: readPayCategories(db).map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          normal_rate_cents: Number(row.normal_rate_cents),
          sunday_rate_cents: Number(row.sunday_rate_cents),
          public_holiday_rate_cents: Number(row.public_holiday_rate_cents),
        })),
        profileCategories: db.prepare("SELECT user_id, pay_category_id FROM employee_profiles ORDER BY user_id").all(),
      });
      assert.deepEqual(simplify(batchRead), simplify(execRead), "split-statement D1 batch must produce identical schema/data state to db.exec");
    } finally {
      execRead.close();
      batchRead.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
