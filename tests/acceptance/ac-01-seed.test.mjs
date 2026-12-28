import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  assertScript,
  cleanupDir,
  columns,
  createSeededDatabase,
  makeTempDir,
  normalizeBool,
  normalizeEmploymentType,
  normalizeWeekStart,
  openDb,
  requireTable,
  runNpmScript,
  snapshotDatabase,
  tableRows,
} from "./helpers.mjs";

// AC-1 / AC-57: single business seed (Kestrel Pavilion business name,
// single Digipark Sydney baseline location, areas, 1 manager + 8 employees),
// reproducible/idempotent `npm run db:reset`, salted password hashes, leave balances.

const SEED_PASSWORD = "demo1234";
const SEED_LOCATIONS = ["Digipark Sydney"];
const SEED_AREAS = [
  { name: "Manager/Supervisor", colour: "#40406d" },
  { name: "Retail", colour: "#ba4993" },
  { name: "Birthday Party", colour: "#d97706" },
  { name: "Reception and 7D Cinema", colour: "#108f6e" },
  { name: "Guest Experience", colour: "#1f77bc" },
  { name: "7D", colour: "#7c3aed" },
];
const LEGACY_AREA_NAMES = ["Floor Lead", "Guest Desk", "Reception", "Kitchen"];
const SEED_EMPLOYEES = [
  { email: "owen@kestrel.test", firstName: "Owen", lastName: "Patel", employmentType: "full-time", area: "Manager/Supervisor", rate: 3250, annual: 20, sick: 10 },
  { email: "tessa@kestrel.test", firstName: "Tessa", lastName: "Brooks", employmentType: "part-time", area: "Guest Experience", rate: 3000, annual: 20, sick: 10 },
  { email: "liam@kestrel.test", firstName: "Liam", lastName: "Novak", employmentType: "casual", area: "Guest Experience", rate: 2950, annual: 0, sick: 0 },
  { email: "sora@kestrel.test", firstName: "Sora", lastName: "Chen", employmentType: "casual", area: "Guest Experience", rate: 2900, annual: 0, sick: 0 },
  { email: "nadia@kestrel.test", firstName: "Nadia", lastName: "Reyes", employmentType: "part-time", area: "Reception and 7D Cinema", rate: 2850, annual: 20, sick: 10 },
  { email: "rianna@kestrel.test", firstName: "Rianna", lastName: "Pereira", employmentType: "casual", area: "Retail", rate: 2700, annual: 0, sick: 0 },
  { email: "vincent@kestrel.test", firstName: "Vincent", lastName: "Chen", employmentType: "full-time", area: "Retail", rate: 2800, annual: 20, sick: 10 },
  { email: "elizabeth@kestrel.test", firstName: "Elizabeth", lastName: "Petrova", employmentType: "full-time", area: "Manager/Supervisor", rate: 3300, annual: 20, sick: 10 },
];
const SEED_MANAGER = {
  email: "maya@kestrel.test",
  firstName: "Maya",
  lastName: "Lin",
  area: "Manager/Supervisor",
  rate: 4500,
};

const PHASE1_TABLES = ["business", "locations", "areas", "users", "employee_profiles", "sessions"];

test("AC-1: package defines db:reset and it creates an isolated seeded SQLite database", () => {
  assertScript("db:reset");
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      for (const table of PHASE1_TABLES) requireTable(db, table);
      for (const required of ["email", "password_hash", "role", "active"]) {
        assert.ok(columns(db, "users").includes(required), `users table must have column ${required}`);
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-1 / AC-57: seed contains one business, one Digipark Sydney location and the six Phase 12 areas/colours in order", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "business");
      requireTable(db, "locations");
      requireTable(db, "areas");

      const businessRows = tableRows(db, "business");
      assert.equal(businessRows.length, 1, "exactly one business must be seeded");
      const business = businessRows[0];
      assert.ok("name" in business && "timezone" in business && "currency" in business, "business table must expose name/timezone/currency");
      assert.ok(
        columns(db, "business").some((c) => /^week_?start$/i.test(c)),
        "business table must expose week_start",
      );
      const weekStartCol = columns(db, "business").find((c) => /^week_?start$/i.test(c));
      assert.equal(business.name, "Kestrel Pavilion");
      assert.equal(business.timezone, "Australia/Sydney");
      assert.equal(business.currency, "AUD");
      assert.equal(
        normalizeWeekStart(business[weekStartCol]),
        "monday",
        `week start must be Monday (got ${business[weekStartCol]})`,
      );

      const locations = tableRows(db, "locations").sort((a, b) => Number(a.id) - Number(b.id));
      const locationNames = locations.map((l) => l.name).sort();
      assert.deepEqual(
        locationNames,
        [...SEED_LOCATIONS].sort(),
        "seeded locations must be exactly Digipark Sydney",
      );
      assert.equal(locations.length, 1, "seed must create exactly one location");
      assert.equal(Number(locations[0].id), 1, "Digipark Sydney baseline location must have id 1");
      assert.equal(locations[0].name, "Digipark Sydney");
      assert.equal(locations[0].address, "1 Harbour Esplanade", "baseline location address must be preserved");
      assert.equal(locations[0].state, "NSW", "baseline location state must be preserved");
      for (const legacy of ["Kestrel Pavilion", "North Quay"]) {
        assert.ok(
          !locationNames.includes(legacy),
          `legacy location ${legacy} must not be seeded as a location`,
        );
      }

      const areas = tableRows(db, "areas").sort((a, b) => Number(a.id) - Number(b.id));
      assert.equal(areas.length, 6, "exactly six areas must be seeded");
      assert.deepEqual(
        areas.map((a) => ({ name: a.name, colour: String(a.colour ?? "").toLowerCase() })),
        SEED_AREAS,
        "seeded areas must be the six Phase 12 defaults in seed order with exact colours",
      );
      const areaNames = new Set(areas.map((a) => String(a.name)));
      for (const legacy of LEGACY_AREA_NAMES) {
        assert.ok(!areaNames.has(legacy), `legacy area ${legacy} must not be seeded`);
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-1: seed contains Maya (manager) plus the eight specified employees with rates, areas and leave balances", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "users");
      requireTable(db, "employee_profiles");
      requireTable(db, "areas");
      requireTable(db, "locations");
      const profileCols = columns(db, "employee_profiles");
      for (const required of [
        "user_id",
        "first_name",
        "last_name",
        "preferred_name",
        "phone",
        "employment_type",
        "start_date",
        "primary_location_id",
        "area_id",
        "hourly_rate_cents",
        "annual_leave_days",
        "sick_leave_days",
      ]) {
        assert.ok(profileCols.includes(required), `employee_profiles must have column ${required}`);
      }

      const rows = db
        .prepare(
          `SELECT u.id, u.email, u.role, u.active,
                  p.first_name, p.last_name, p.employment_type, p.start_date,
                  p.primary_location_id, p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days,
                  a.name AS area_name, l.name AS location_name
           FROM users u
           JOIN employee_profiles p ON p.user_id = u.id
           JOIN areas a ON a.id = p.area_id
           JOIN locations l ON l.id = p.primary_location_id`,
        )
        .all();
      assert.equal(rows.length, 9, "seed must contain exactly 9 staff accounts (1 manager + 8 employees)");
      const byEmail = new Map(rows.map((r) => [r.email, r]));

      const manager = byEmail.get(SEED_MANAGER.email);
      assert.ok(manager, "seeded manager maya@kestrel.test must exist");
      assert.equal(manager.role, "manager");
      assert.equal(normalizeBool(manager.active), true);
      assert.equal(manager.first_name, SEED_MANAGER.firstName);
      assert.equal(manager.last_name, SEED_MANAGER.lastName);
      assert.equal(manager.area_name, SEED_MANAGER.area);
      assert.equal(manager.location_name, "Digipark Sydney");
      assert.equal(Number(manager.primary_location_id), 1);
      assert.equal(Number(manager.hourly_rate_cents), SEED_MANAGER.rate);

      const managerCount = rows.filter((r) => r.role === "manager" && r.email.endsWith("@kestrel.test")).length;
      assert.equal(managerCount, 1, "seed must contain one manager account");

      for (const expected of SEED_EMPLOYEES) {
        const row = byEmail.get(expected.email);
        assert.ok(row, `seeded employee ${expected.email} must exist`);
        assert.equal(row.role, "employee", `${expected.email} role`);
        assert.equal(normalizeBool(row.active), true, `${expected.email} must be active`);
        assert.equal(row.first_name, expected.firstName, `${expected.email} first name`);
        assert.equal(row.last_name, expected.lastName, `${expected.email} last name`);
        assert.equal(
          normalizeEmploymentType(row.employment_type),
          expected.employmentType,
          `${expected.email} employment type`,
        );
        assert.equal(row.area_name, expected.area, `${expected.email} area`);
        assert.equal(Number(row.hourly_rate_cents), expected.rate, `${expected.email} hourly rate cents`);
        assert.equal(Number(row.annual_leave_days), expected.annual, `${expected.email} annual leave days`);
        assert.equal(Number(row.sick_leave_days), expected.sick, `${expected.email} sick leave days`);
        assert.match(String(row.start_date ?? ""), /^\d{4}-\d{2}-\d{2}$/, `${expected.email} start date format`);
        assert.equal(row.location_name, "Digipark Sydney", `${expected.email} primary location must be Digipark Sydney`);
        assert.equal(Number(row.primary_location_id), 1, `${expected.email} primary_location_id must be 1`);
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-1: seeded passwords are stored only as distinct salted hashes (never plaintext or unsalted)", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      const users = tableRows(db, "users");
      assert.equal(users.length, 9);
      const hashCol = columns(db, "users").find((c) => /password_?hash/i.test(c));
      assert.ok(hashCol, "users table must have a password_hash column");
      const quickHashes = new Set([
        crypto.createHash("md5").update(SEED_PASSWORD).digest("hex"),
        crypto.createHash("sha1").update(SEED_PASSWORD).digest("hex"),
        crypto.createHash("sha256").update(SEED_PASSWORD).digest("hex"),
      ]);
      const hashes = [];
      for (const user of users) {
        const hash = String(user[hashCol] ?? "");
        assert.ok(hash.length >= 32, `password hash for ${user.email} must be a real hash`);
        assert.notEqual(hash, SEED_PASSWORD, `${user.email} must not store plaintext password`);
        assert.ok(!hash.includes(SEED_PASSWORD), `${user.email} hash must not contain plaintext password`);
        assert.ok(!quickHashes.has(hash.toLowerCase()), `${user.email} must not use an unsalted quick hash`);
        for (const [column, value] of Object.entries(user)) {
          assert.notEqual(
            String(value ?? ""),
            SEED_PASSWORD,
            `users.${column} for ${user.email} must not contain plaintext password`,
          );
        }
        hashes.push(hash);
      }
      assert.equal(
        new Set(hashes).size,
        hashes.length,
        "every seeded user must have a unique hash (per-user salt) for the same password",
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-1: db:reset is reproducible/deterministic and data persists across reconnects without duplicate seed rows", () => {
  const dir = makeTempDir();
  const dbPath = `${dir}/repeat.db`;
  try {
    const first = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(first.status, 0, `first db:reset failed:\n${first.stdout}\n${first.stderr}`);
    const snapshot1 = snapshotDatabase(dbPath, PHASE1_TABLES);

    const second = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(second.status, 0, `second db:reset failed:\n${second.stdout}\n${second.stderr}`);
    const snapshot2 = snapshotDatabase(dbPath, PHASE1_TABLES);

    assert.deepEqual(snapshot2, snapshot1, "repeated db:reset must yield the same deterministic baseline");
    assert.equal(snapshot2.business.length, 1);
    assert.equal(snapshot2.locations.length, 1);
    assert.equal(snapshot2.areas.length, 6);
    assert.equal(snapshot2.users.length, 9);
    assert.equal(snapshot2.employee_profiles.length, 9);

    // Re-opening the file on a fresh connection must see the same persisted rows.
    const db = openDb(dbPath);
    try {
      const business = tableRows(db, "business");
      assert.equal(business.length, 1);
      assert.equal(business[0].name, "Kestrel Pavilion");
      assert.equal(tableRows(db, "users").length, 9);
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
