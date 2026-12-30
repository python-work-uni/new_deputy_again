import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  cleanupDir,
  columns,
  createSeededDatabase,
  makeTempDir,
  openDb,
  repoPath,
  runNpmScript,
  snapshotDatabase,
  tableExists,
  tableRows,
} from "./helpers.mjs";
import {
  assertRepoFile,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-59: data model/defaults across fresh local seed, fresh production
// bootstrap and provision:staff compatibility.
// - npm run db:reset seeds exactly Casual 3305/4600/7200,
//   Part-time(Employees) 0/0/0, Part-time(Managers) 0/0/0 in order; all
//   seeded profiles are unassigned with existing rates/roles/areas/locations/
//   leave unchanged; reset is deterministic/idempotent.
// - bootstrapProductionManager on a fresh DB creates business + baseline + six
//   areas + private manager + the same three categories; manager profile is
//   unassigned with existing fields/rates unchanged; refusal/atomicity intact.
// - provision:staff after migration 008 on a simulated production baseline
//   keeps exact 24-account behavior, leaves new/reused profiles unassigned
//   with unchanged rates, category defaults untouched, refusals intact.

const EXPECTED_DEFAULTS = [
  { id: 1, name: "Casual", normalRateCents: 3305, sundayRateCents: 4600, publicHolidayRateCents: 7200 },
  { id: 2, name: "Part-time(Employees)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
  { id: 3, name: "Part-time(Managers)", normalRateCents: 0, sundayRateCents: 0, publicHolidayRateCents: 0 },
];

function requirePayCategoryTable(db) {
  assert.ok(
    tableExists(db, "pay_categories"),
    `Phase 14 requires a pay_categories table (found tables: ${db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((row) => row.name)
      .join(", ")})`,
  );
  assert.ok(
    columns(db, "employee_profiles").includes("pay_category_id"),
    "employee_profiles must have a pay_category_id column",
  );
}

function assertDefaults(db) {
  const rows = db
    .prepare(
      `SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at
         FROM pay_categories ORDER BY id`,
    )
    .all();
  assert.deepEqual(
    rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      normalRateCents: Number(row.normal_rate_cents),
      sundayRateCents: Number(row.sunday_rate_cents),
      publicHolidayRateCents: Number(row.public_holiday_rate_cents),
    })),
    EXPECTED_DEFAULTS,
    "exactly three default pay categories must exist in id order with exact names/rates",
  );
  assert.equal(rows.length, 3, "only the three default categories may be seeded");
  for (const row of rows) {
    assert.ok(String(row.created_at ?? "").trim().length > 0, "pay_categories.created_at must be populated");
    assert.ok(String(row.updated_at ?? "").trim().length > 0, "pay_categories.updated_at must be populated");
  }
}

function assertAllSeededStaffUnassigned(db) {
  const rows = db
    .prepare("SELECT user_id, pay_category_id FROM employee_profiles ORDER BY user_id")
    .all();
  assert.equal(rows.length, 9, "seed must still have nine staff profiles");
  assert.ok(
    rows.every((row) => row.pay_category_id === null),
    "all seeded staff profiles must start with pay_category_id NULL",
  );
}

test("AC-59 seed: fresh db:reset creates exactly three default categories and leaves all seeded staff unassigned with unchanged rates/roles/areas/locations/leave", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requirePayCategoryTable(db);
      assertDefaults(db);
      assertAllSeededStaffUnassigned(db);
      const profileCols = columns(db, "employee_profiles");
      for (const required of [
        "hourly_rate_cents",
        "area_id",
        "primary_location_id",
        "annual_leave_days",
        "sick_leave_days",
      ]) {
        assert.ok(profileCols.includes(required), `employee_profiles must keep ${required}`);
      }
      const rows = db
        .prepare(
          `SELECT u.email, u.role, p.hourly_rate_cents, p.area_id, p.primary_location_id,
                  p.annual_leave_days, p.sick_leave_days, a.name AS area_name, l.name AS location_name
             FROM users u
             JOIN employee_profiles p ON p.user_id = u.id
             JOIN areas a ON a.id = p.area_id
             JOIN locations l ON l.id = p.primary_location_id
            ORDER BY u.email`,
        )
        .all();
      assert.equal(rows.length, 9);
      const byEmail = new Map(rows.map((row) => [String(row.email), row]));
      assert.equal(byEmail.get("maya@kestrel.test").role, "manager");
      assert.equal(Number(byEmail.get("maya@kestrel.test").hourly_rate_cents), 4500);
      assert.equal(byEmail.get("maya@kestrel.test").area_name, "Manager/Supervisor");
      assert.equal(Number(byEmail.get("owen@kestrel.test").hourly_rate_cents), 3250);
      assert.equal(byEmail.get("owen@kestrel.test").area_name, "Manager/Supervisor");
      assert.equal(Number(byEmail.get("tessa@kestrel.test").hourly_rate_cents), 3000);
      assert.equal(byEmail.get("tessa@kestrel.test").area_name, "Guest Experience");
      assert.equal(Number(byEmail.get("liam@kestrel.test").hourly_rate_cents), 2950);
      assert.equal(Number(byEmail.get("sora@kestrel.test").hourly_rate_cents), 2900);
      assert.equal(Number(byEmail.get("nadia@kestrel.test").hourly_rate_cents), 2850);
      assert.equal(Number(byEmail.get("rianna@kestrel.test").hourly_rate_cents), 2700);
      assert.equal(Number(byEmail.get("vincent@kestrel.test").hourly_rate_cents), 2800);
      assert.equal(Number(byEmail.get("elizabeth@kestrel.test").hourly_rate_cents), 3300);
      for (const row of rows) {
        assert.equal(row.location_name, "Digipark Sydney", `${row.email} keeps Digipark Sydney`);
        assert.equal(Number(row.primary_location_id), 1, `${row.email} primary location id unchanged`);
      }
      assert.equal(Number(byEmail.get("tessa@kestrel.test").annual_leave_days), 20);
      assert.equal(Number(byEmail.get("tessa@kestrel.test").sick_leave_days), 10);
      assert.equal(Number(byEmail.get("liam@kestrel.test").annual_leave_days), 0);
      assert.equal(Number(byEmail.get("liam@kestrel.test").sick_leave_days), 0);
      assert.equal(tableRows(db, "shifts").length, 0, "baseline seed does not seed shifts");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 seed: repeated db:reset and direct re-seed are deterministic/idempotent and never auto-assign staff by employment type or role", () => {
  const dir = makeTempDir("harbourline-ac59-seed-idem-");
  const dbPath = path.join(dir, "repeat.db");
  try {
    const first = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(first.status, 0, `first db:reset failed:\n${first.stdout}\n${first.stderr}`);
    const second = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(second.status, 0, `second db:reset failed:\n${second.stdout}\n${second.stderr}`);
    const snap1 = snapshotDatabase(dbPath, ["pay_categories", "employee_profiles"]);
    const third = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(third.status, 0, `third db:reset failed:\n${third.stdout}\n${third.stderr}`);
    const snap2 = snapshotDatabase(dbPath, ["pay_categories", "employee_profiles"]);
    assert.deepEqual(snap2, snap1, "repeated db:reset must yield identical pay categories and staff profiles");
    assert.ok(tableExists(openDb(dbPath), "pay_categories"), "reset must leave pay_categories table");
    const db = openDb(dbPath);
    try {
      assertDefaults(db);
      assertAllSeededStaffUnassigned(db);
      // Casual staff (Liam, Sora, Rianna) must NOT be auto-assigned to Casual category.
      const casuals = db
        .prepare(
          `SELECT u.email FROM users u JOIN employee_profiles p ON p.user_id = u.id
            WHERE p.employment_type = 'casual' ORDER BY u.email`,
        )
        .all();
      assert.ok(casuals.length >= 3, "seed has casual staff fixtures");
      const assigned = db
        .prepare(
          `SELECT COUNT(*) AS count FROM employee_profiles WHERE pay_category_id IS NOT NULL`,
        )
        .get();
      assert.equal(Number(assigned.count), 0, "seed must not auto-assign any staff by employment type or role");
    } finally {
      db.close();
    }

    // Calling seedDatabaseIfEmpty directly on an already-seeded DB must not add/alter categories or assignments.
    const before = snapshotDatabase(dbPath, ["pay_categories", "employee_profiles"]);
    const code = `
      import assert from "node:assert/strict";
      const { getDb } = await import("./src/lib/db.ts");
      const { seedDatabaseIfEmpty } = await import("./src/lib/seed.ts");
      const db = await getDb();
      await seedDatabaseIfEmpty(db);
    `;
    runTsxCheck(code, {
      label: "AC-59 direct seedDatabaseIfEmpty idempotency",
      env: { DATABASE_PATH: dbPath },
    });
    const after = snapshotDatabase(dbPath, ["pay_categories", "employee_profiles"]);
    assert.deepEqual(after, before, "re-running seedDatabaseIfEmpty must be a deterministic no-op");
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 bootstrap: fresh production bootstrap creates the three default categories, leaves the private manager unassigned with existing baseline fields, refuses second runs and rolls back atomically", () => {
  assertRepoFile("src/lib/bootstrap.ts", "Phase 14 requires src/lib/bootstrap.ts");
  assertRepoFile("migrations/008_phase14_pay_categories.sql", "Phase 14 requires migration 008");
  const dir = makeTempDir("harbourline-ac59-bootstrap-");
  try {
    const code = `
      import assert from "node:assert/strict";
      import { mkdirSync, readFileSync, readdirSync } from "node:fs";
      import path from "node:path";
      import { DatabaseSync } from "node:sqlite";
      const root = ${JSON.stringify(dir)};
      const migrationFiles = readdirSync("migrations").filter((file) => /^\\d{3}_[a-z0-9_]+\\.sql$/.test(file)).sort();
      const freshDb = (name) => {
        const dbPath = path.join(root, name);
        const raw = new DatabaseSync(dbPath);
        raw.exec("PRAGMA foreign_keys = ON;");
        for (const file of migrationFiles) raw.exec(readFileSync(path.join("migrations", file), "utf8"));
        raw.close();
        return dbPath;
      };
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { bootstrapProductionManager } = await import("./src/lib/bootstrap.ts");
      const expectedDefaults = ${JSON.stringify(EXPECTED_DEFAULTS)};

      const valid = createNodeSqlDatabase(freshDb("valid.sqlite"));
      const hasTable = async (name) => {
        const row = await valid.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").bind(name).first();
        return Boolean(row);
      };
      assert.ok(await hasTable("pay_categories"), "migration 008 must create pay_categories before bootstrap runs");
      const email = "manager@harbourline.test";
      const password = "Strong-Bootstrap-Pass-42!";
      const created = await bootstrapProductionManager(valid, {
        BOOTSTRAP_MANAGER_EMAIL: email,
        BOOTSTRAP_MANAGER_PASSWORD: password,
        BOOTSTRAP_MANAGER_FIRST_NAME: "Avery",
        BOOTSTRAP_MANAGER_LAST_NAME: "Quinn",
      });
      assert.equal(created.created, true);
      assert.equal(created.role, "manager");

      const categoryRows = await valid
        .prepare("SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at FROM pay_categories ORDER BY id")
        .all();
      assert.deepEqual(
        categoryRows.map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          normalRateCents: Number(row.normal_rate_cents),
          sundayRateCents: Number(row.sunday_rate_cents),
          publicHolidayRateCents: Number(row.public_holiday_rate_cents),
        })),
        expectedDefaults,
        "fresh bootstrap must create the exact three default categories in order",
      );
      for (const row of categoryRows) {
        assert.ok(String(row.created_at ?? "").trim().length > 0);
        assert.ok(String(row.updated_at ?? "").trim().length > 0);
      }

      const profileCols = await valid.prepare("PRAGMA table_info(employee_profiles)").all();
      assert.ok(profileCols.some((col) => String(col.name) === "pay_category_id"), "profile must have pay_category_id");
      const profile = await valid.prepare("SELECT * FROM employee_profiles WHERE user_id = ?").bind(Number(created.userId)).first();
      assert.ok(profile, "bootstrap creates manager profile");
      assert.equal(profile.pay_category_id, null, "bootstrap manager profile must start unassigned");
      assert.equal(profile.first_name, "Avery");
      assert.equal(profile.last_name, "Quinn");
      assert.equal(profile.preferred_name, "Avery");
      assert.equal(profile.employment_type, "full-time");
      assert.equal(Number(profile.primary_location_id), 1);
      assert.equal(Number(profile.area_id), 1);
      assert.equal(Number(profile.hourly_rate_cents), 0, "bootstrap hourly rate stays 0");
      assert.equal(Number(profile.annual_leave_days), 20);
      assert.equal(Number(profile.sick_leave_days), 10);
      assert.match(String(profile.start_date ?? ""), /^\\d{4}-\\d{2}-\\d{2}$/);

      const counts = {};
      for (const table of ["business", "locations", "areas", "users", "employee_profiles", "pay_categories"]) {
        counts[table] = Number((await valid.prepare("SELECT COUNT(*) AS count FROM " + table).first()).count);
      }
      assert.deepEqual(counts, {
        business: 1,
        locations: 1,
        areas: 6,
        users: 1,
        employee_profiles: 1,
        pay_categories: 3,
      });
      const area = await valid
        .prepare("SELECT a.name AS name FROM employee_profiles p JOIN areas a ON a.id = p.area_id WHERE p.user_id = ?")
        .bind(Number(created.userId))
        .first();
      assert.equal(area.name, "Manager/Supervisor");
      const location = await valid
        .prepare("SELECT l.name AS name FROM employee_profiles p JOIN locations l ON l.id = p.primary_location_id WHERE p.user_id = ?")
        .bind(Number(created.userId))
        .first();
      assert.equal(location.name, "Digipark Sydney");

      const beforeSecond = JSON.stringify({
        users: await valid.prepare("SELECT id, email, role, active FROM users ORDER BY id").all(),
        profiles: await valid.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
        categories: await valid.prepare("SELECT * FROM pay_categories ORDER BY id").all(),
      });
      await assert.rejects(
        bootstrapProductionManager(valid, {
          BOOTSTRAP_MANAGER_EMAIL: "second@harbourline.test",
          BOOTSTRAP_MANAGER_PASSWORD: "Another-Strong-Pass-99!",
        }),
        /manager|existing|already|bootstrap/i,
        "bootstrap must still refuse a second manager",
      );
      const afterSecond = JSON.stringify({
        users: await valid.prepare("SELECT id, email, role, active FROM users ORDER BY id").all(),
        profiles: await valid.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
        categories: await valid.prepare("SELECT * FROM pay_categories ORDER BY id").all(),
      });
      assert.equal(afterSecond, beforeSecond, "refused bootstrap must not change categories or profiles");

      // Atomicity: a failure mid-batch rolls back business/locations/areas/categories/manager together.
      const rollbackPath = freshDb("rollback.sqlite");
      const rollbackRaw = new DatabaseSync(rollbackPath);
      rollbackRaw.exec("PRAGMA foreign_keys = ON;");
      rollbackRaw.exec(
        "CREATE TRIGGER fail_bootstrap_profile BEFORE INSERT ON employee_profiles BEGIN SELECT RAISE(ABORT, 'simulated bootstrap failure'); END",
      );
      rollbackRaw.close();
      const rollback = createNodeSqlDatabase(rollbackPath);
      await assert.rejects(
        bootstrapProductionManager(rollback, {
          BOOTSTRAP_MANAGER_EMAIL: "rollback@harbourline.test",
          BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-43!",
        }),
        /simulated bootstrap failure|abort|constraint/i,
      );
      for (const table of ["business", "locations", "areas", "users", "employee_profiles", "pay_categories"]) {
        const count = Number((await rollback.prepare("SELECT COUNT(*) AS count FROM " + table).first()).count);
        assert.equal(count, 0, "failed bootstrap must roll back " + table);
      }
    `;
    runTsxCheck(code, {
      label: "AC-59 production bootstrap pay categories",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 provision:staff compatibility: migrated production baseline provisions exact 24 accounts unassigned with unchanged rates and category defaults intact", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 14 keeps src/lib/provision-staff.ts");
  assertRepoFile("migrations/008_phase14_pay_categories.sql", "Phase 14 requires migration 008");
  const dir = makeTempDir("harbourline-ac59-provision-");
  try {
    const dbPath = path.join(dir, "production-baseline.sqlite");
    // Build the legacy production baseline (migrations 001..007 + business/locations/areas/staff/sessions),
    // then apply migration 008 exactly as production will.
    const files = readdirSync(repoPath("migrations"))
      .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
      .filter((name) => Number(name.slice(0, 3)) <= 7)
      .sort();
    const db = new DatabaseSync(dbPath);
    try {
      db.exec("PRAGMA foreign_keys = ON;");
      for (const file of files) {
        db.exec(readFileSync(path.join(repoPath("migrations"), file), "utf8"));
      }
      const now = "2026-12-27T00:00:00.000Z";
      const future = "2030-01-01T00:00:00.000Z";
      const hash = `scrypt$${"1".repeat(32)}$${"2".repeat(128)}`;
      db.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").run(
        "Kestrel Pavilion",
        "Australia/Sydney",
        "AUD",
        "monday",
      );
      db.prepare("INSERT INTO locations (id, name, address, state) VALUES (1, ?, ?, ?)").run(
        "Digipark Sydney",
        "1 Harbour Esplanade",
        "NSW",
      );
      const areaNames = ["Manager/Supervisor", "Retail", "Birthday Party", "Reception and 7D Cinema", "Guest Experience", "7D"];
      const areaIds = {};
      for (const name of areaNames) {
        const res = db.prepare("INSERT INTO areas (name, colour) VALUES (?, ?)").run(name, "#40406d");
        areaIds[name] = Number(res.lastInsertRowid);
      }
      const insertUser = db.prepare(
        "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
      );
      const insertProfile = db.prepare(
        `INSERT INTO employee_profiles (
           user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
           primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
         ) VALUES (?, ?, ?, ?, '', ?, ?, 1, ?, ?, ?, ?)`,
      );
      const managerId = Number(
        insertUser.run("manager01@digipark.com.au", hash, "manager", now, now).lastInsertRowid,
      );
      insertProfile.run(managerId, "Manager", "Account", "Manager", "full-time", "2026-12-25", areaIds["Manager/Supervisor"], 0, 20, 10);
      const ryanId = Number(insertUser.run("ryan@digipark.com.au", hash, "employee", now, now).lastInsertRowid);
      insertProfile.run(ryanId, "Ryan", "Liang", "Ryan", "casual", "2026-12-21", areaIds["Reception and 7D Cinema"], 3305, 0, 0);
      db.prepare(
        "INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)",
      ).run("baseline-manager-session-1", managerId, future, now);
      db.prepare(
        "INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)",
      ).run("baseline-ryan-session-1", ryanId, future, now);
      db.exec(readFileSync(repoPath("migrations/008_phase14_pay_categories.sql"), "utf8"));
      assert.deepEqual(
        db
          .prepare(
            "SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents FROM pay_categories ORDER BY id",
          )
          .all()
          .map((row) => ({
            id: Number(row.id),
            name: String(row.name),
            normalRateCents: Number(row.normal_rate_cents),
            sundayRateCents: Number(row.sunday_rate_cents),
            publicHolidayRateCents: Number(row.public_holiday_rate_cents),
          })),
        EXPECTED_DEFAULTS,
        "migration 008 must create defaults on the existing production baseline",
      );
    } finally {
      db.close();
    }

    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { provisionStaffAccounts, PROVISION_STAFF_MANIFEST } = await import("./src/lib/provision-staff.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      const beforeCategories = JSON.stringify(
        (await db.prepare("SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at FROM pay_categories ORDER BY id").all()),
      );
      const result = await provisionStaffAccounts(db);
      assert.deepEqual(
        {
          total: result.total,
          managers: result.managers,
          employees: result.employees,
          created: result.created,
          reused: result.reused,
        },
        { total: 24, managers: 5, employees: 19, created: 22, reused: 2 },
        "provision must keep exact 24/5/19/22/2 result",
      );
      assert.doesNotMatch(JSON.stringify(result), /Demo1234|demo1234|scrypt\\$|password_hash|token_hash/i, "provision result must stay secret-free");

      const afterCategories = JSON.stringify(
        (await db.prepare("SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at FROM pay_categories ORDER BY id").all()),
      );
      assert.equal(afterCategories, beforeCategories, "provision:staff must not modify default pay categories");

      const rows = await db
        .prepare(
          "SELECT u.email, p.hourly_rate_cents, p.pay_category_id, p.employment_type, p.annual_leave_days, p.sick_leave_days FROM users u JOIN employee_profiles p ON p.user_id = u.id ORDER BY lower(u.email)",
        )
        .all();
      assert.equal(rows.length, 24, "exactly 24 users/profiles after provisioning");
      assert.ok(rows.every((row) => row.pay_category_id === null), "all provisioned and reused accounts must remain unassigned");
      const byEmail = new Map(rows.map((row) => [String(row.email).toLowerCase(), row]));
      assert.equal(Number(byEmail.get("ryan@digipark.com.au").hourly_rate_cents), 3305, "reused Ryan rate must stay 3305");
      assert.equal(Number(byEmail.get("digipark@digipark.com.au").hourly_rate_cents), 0, "reused manager rate must stay 0");
      const manifestByEmail = new Map(PROVISION_STAFF_MANIFEST.map((entry) => [entry.email.toLowerCase(), entry]));
      for (const row of rows) {
        const expected = manifestByEmail.get(String(row.email).toLowerCase());
        assert.ok(expected, "provisioned email must come from manifest: " + row.email);
        assert.equal(Number(row.hourly_rate_cents), expected.hourlyRateCents, "hourly rate must match manifest for " + row.email);
        assert.equal(Number(row.annual_leave_days), expected.annualLeaveDays);
        assert.equal(Number(row.sick_leave_days), expected.sickLeaveDays);
      }

      const dump = async () =>
        JSON.stringify({
          users: await db.prepare("SELECT id, email, password_hash, role, active FROM users ORDER BY id").all(),
          profiles: await db.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
          categories: await db.prepare("SELECT * FROM pay_categories ORDER BY id").all(),
        });
      const beforeSecond = await dump();
      await assert.rejects(provisionStaffAccounts(db), /provision|refus|already|second|baseline|conflict|expected|existing/i, "second provisioning run must refuse");
      assert.equal(await dump(), beforeSecond, "second-run refusal must leave profiles and categories unchanged");
    `;
    runTsxCheck(code, {
      label: "AC-59 provision:staff compatibility",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 180_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-59 provision:staff remains atomic on a migrated baseline: failed batch rolls back accounts while categories stay unchanged", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 14 keeps src/lib/provision-staff.ts");
  assertRepoFile("migrations/008_phase14_pay_categories.sql", "Phase 14 requires migration 008");
  const dir = makeTempDir("harbourline-ac59-provision-atomic-");
  try {
    const dbPath = path.join(dir, "rollback.sqlite");
    // Reuse the simulated production baseline builder by importing the helper
    // logic from ac-49 would couple fixtures; build a minimal valid baseline.
    const files = readdirSync(repoPath("migrations"))
      .filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
      .filter((name) => Number(name.slice(0, 3)) <= 7)
      .sort();
    const raw = new DatabaseSync(dbPath);
    let beforeCategories;
    let beforeUsers;
    try {
      raw.exec("PRAGMA foreign_keys = ON;");
      for (const file of files) raw.exec(readFileSync(path.join(repoPath("migrations"), file), "utf8"));
      const now = "2026-12-27T00:00:00.000Z";
      const future = "2030-01-01T00:00:00.000Z";
      const hash = `scrypt$${"3".repeat(32)}$${"4".repeat(128)}`;
      raw.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").run("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday");
      raw.prepare("INSERT INTO locations (id, name, address, state) VALUES (1, ?, ?, ?)").run("Digipark Sydney", "1 Harbour Esplanade", "NSW");
      const areaNames = ["Manager/Supervisor", "Retail", "Birthday Party", "Reception and 7D Cinema", "Guest Experience", "7D"];
      const areaIds = {};
      for (const name of areaNames) {
        areaIds[name] = Number(raw.prepare("INSERT INTO areas (name, colour) VALUES (?, ?)").run(name, "#40406d").lastInsertRowid);
      }
      const insertUser = raw.prepare(
        "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
      );
      const insertProfile = raw.prepare(
        `INSERT INTO employee_profiles (
           user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
           primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
         ) VALUES (?, ?, ?, ?, '', ?, ?, 1, ?, ?, ?, ?)`,
      );
      const managerId = Number(insertUser.run("manager01@digipark.com.au", hash, "manager", now, now).lastInsertRowid);
      insertProfile.run(managerId, "Manager", "Account", "Manager", "full-time", "2026-12-25", areaIds["Manager/Supervisor"], 0, 20, 10);
      const ryanId = Number(insertUser.run("ryan@digipark.com.au", hash, "employee", now, now).lastInsertRowid);
      insertProfile.run(ryanId, "Ryan", "Liang", "Ryan", "casual", "2026-12-21", areaIds["Reception and 7D Cinema"], 3305, 0, 0);
      raw.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)").run("s1", managerId, future, now);
      raw.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)").run("s2", ryanId, future, now);
      raw.exec(readFileSync(repoPath("migrations/008_phase14_pay_categories.sql"), "utf8"));
      raw.exec(
        `CREATE TRIGGER fail_provision_insert BEFORE INSERT ON users
         WHEN NEW.email = 'zyra@digipark.com.au'
         BEGIN SELECT RAISE(ABORT, 'simulated provisioning failure'); END`,
      );
      beforeCategories = JSON.stringify(raw.prepare("SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents FROM pay_categories ORDER BY id").all());
      beforeUsers = JSON.stringify(raw.prepare("SELECT id, email, role, active FROM users ORDER BY id").all());
    } finally {
      raw.close();
    }
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      await assert.rejects(provisionStaffAccounts(db), /simulated provisioning failure|abort|constraint/i);
    `;
    runTsxCheck(code, {
      label: "AC-59 provision atomic rollback",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
    const check = openDb(dbPath);
    try {
      assert.equal(
        JSON.stringify(check.prepare("SELECT id, name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents FROM pay_categories ORDER BY id").all()),
        beforeCategories,
        "failed provisioning batch must leave defaults unchanged",
      );
      assert.equal(
        JSON.stringify(check.prepare("SELECT id, email, role, active FROM users ORDER BY id").all()),
        beforeUsers,
        "failed provisioning batch must roll back every user/profile change",
      );
      const assigned = check.prepare("SELECT COUNT(*) AS count FROM employee_profiles WHERE pay_category_id IS NOT NULL").get();
      assert.equal(Number(assigned.count), 0);
      const activeSessions = check.prepare("SELECT COUNT(*) AS count FROM sessions WHERE revoked_at IS NULL").get();
      assert.equal(Number(activeSessions.count), 2, "failed provisioning batch must keep baseline sessions active");
    } finally {
      check.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
