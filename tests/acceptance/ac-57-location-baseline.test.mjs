import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  cleanupDir,
  createSeededDatabase,
  makeTempDir,
  openDb,
  tableRows,
} from "./helpers.mjs";
import {
  assertRepoFile,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-57: single Digipark Sydney baseline location. Fresh seed/reset creates
// exactly one location Digipark Sydney (id 1, preserved address/state) with all
// seeded staff primary locations attached, business name still Kestrel Pavilion,
// all other seed rows unchanged and seed deterministic/idempotent. Fresh
// production bootstrap creates business + one Digipark Sydney location (id 1) +
// six areas + private manager attached to location 1, no North Quay/second
// location. provision:staff manifest/preflight requires Digipark Sydney (not
// legacy names), attaches all 24 accounts to it and refuses legacy baselines.

const BASELINE_HASH = `scrypt$${"1".repeat(32)}$${"2".repeat(128)}`;
const EXPECTED_STAFF = [
  { email: "owen@kestrel.test", firstName: "Owen", lastName: "Patel", role: "employee", area: "Manager/Supervisor", rate: 3250, annual: 20, sick: 10 },
  { email: "tessa@kestrel.test", firstName: "Tessa", lastName: "Brooks", role: "employee", area: "Guest Experience", rate: 3000, annual: 20, sick: 10 },
  { email: "liam@kestrel.test", firstName: "Liam", lastName: "Novak", role: "employee", area: "Guest Experience", rate: 2950, annual: 0, sick: 0 },
  { email: "sora@kestrel.test", firstName: "Sora", lastName: "Chen", role: "employee", area: "Guest Experience", rate: 2900, annual: 0, sick: 0 },
  { email: "nadia@kestrel.test", firstName: "Nadia", lastName: "Reyes", role: "employee", area: "Reception and 7D Cinema", rate: 2850, annual: 20, sick: 10 },
  { email: "rianna@kestrel.test", firstName: "Rianna", lastName: "Pereira", role: "employee", area: "Retail", rate: 2700, annual: 0, sick: 0 },
  { email: "vincent@kestrel.test", firstName: "Vincent", lastName: "Chen", role: "employee", area: "Retail", rate: 2800, annual: 20, sick: 10 },
  { email: "elizabeth@kestrel.test", firstName: "Elizabeth", lastName: "Petrova", role: "employee", area: "Manager/Supervisor", rate: 3300, annual: 20, sick: 10 },
  { email: "maya@kestrel.test", firstName: "Maya", lastName: "Lin", role: "manager", area: "Manager/Supervisor", rate: 4500, annual: 20, sick: 10 },
];

test("AC-57 seed: fresh db:reset creates exactly one Digipark Sydney baseline location with all staff attached and seed remains deterministic/idempotent", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      const locations = tableRows(db, "locations").sort((a, b) => Number(a.id) - Number(b.id));
      assert.deepEqual(
        locations.map((row) => ({
          id: Number(row.id),
          name: String(row.name),
          address: String(row.address),
          state: String(row.state),
        })),
        [{ id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" }],
        "seed must create exactly one Digipark Sydney location (id 1) and no legacy Kestrel Pavilion/North Quay location rows",
      );
      const business = tableRows(db, "business");
      assert.equal(business.length, 1);
      assert.equal(business[0].name, "Kestrel Pavilion", "business name must remain Kestrel Pavilion");
      assert.equal(business[0].timezone, "Australia/Sydney");
      assert.equal(business[0].currency, "AUD");

      const staffRows = db
        .prepare(
          `SELECT u.email, u.role, p.first_name, p.last_name, p.primary_location_id,
                  l.name AS location_name, a.name AS area_name, p.hourly_rate_cents,
                  p.annual_leave_days, p.sick_leave_days, p.start_date, p.employment_type
           FROM users u
           JOIN employee_profiles p ON p.user_id = u.id
           JOIN locations l ON l.id = p.primary_location_id
           JOIN areas a ON a.id = p.area_id
           ORDER BY u.email`,
        )
        .all();
      assert.equal(staffRows.length, 9, "seed must contain one manager + eight employees");
      assert.deepEqual(
        staffRows.map((row) => ({
          email: String(row.email),
          firstName: String(row.first_name),
          lastName: String(row.last_name),
          role: String(row.role),
          area: String(row.area_name),
          rate: Number(row.hourly_rate_cents),
          annual: Number(row.annual_leave_days),
          sick: Number(row.sick_leave_days),
        })),
        [...EXPECTED_STAFF].sort((a, b) => a.email.localeCompare(b.email)),
        "all seeded staff emails/roles/rates/areas/leave must remain unchanged",
      );
      for (const row of staffRows) {
        assert.equal(Number(row.primary_location_id), 1, `${row.email} must attach to location 1`);
        assert.equal(row.location_name, "Digipark Sydney", `${row.email} location name`);
      }
      const areas = tableRows(db, "areas").sort((a, b) => Number(a.id) - Number(b.id));
      assert.deepEqual(
        areas.map((row) => ({ name: row.name, colour: String(row.colour).toLowerCase() })),
        [
          { name: "Manager/Supervisor", colour: "#40406d" },
          { name: "Retail", colour: "#ba4993" },
          { name: "Birthday Party", colour: "#d97706" },
          { name: "Reception and 7D Cinema", colour: "#108f6e" },
          { name: "Guest Experience", colour: "#1f77bc" },
          { name: "7D", colour: "#7c3aed" },
        ],
        "six areas in seed order must remain unchanged",
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }

  const seedSource = readRepoText("src/lib/seed.ts");
  assert.ok(seedSource.includes("Digipark Sydney"), "src/lib/seed.ts must define Digipark Sydney");
  assert.ok(!seedSource.includes("North Quay"), "src/lib/seed.ts must not mention legacy North Quay");
  assert.ok(
    !/location:\s*"Kestrel Pavilion"/.test(seedSource),
    "seed staff locations must no longer be Kestrel Pavilion",
  );
  assert.ok(
    seedSource.includes('"Kestrel Pavilion"'),
    "src/lib/seed.ts business name must remain Kestrel Pavilion",
  );
});

test("AC-57 seed: seedDatabaseIfEmpty remains idempotent and does not duplicate the single location or staff", () => {
  const dir = makeTempDir("harbourline-ac57-seed-idempotent-");
  try {
    const dbPath = path.join(dir, "seed-idempotent.sqlite");
    createFreshMigratedDatabaseFile(dbPath);
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { seedDatabaseIfEmpty } = await import("./src/lib/seed.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      await seedDatabaseIfEmpty(db);
      await seedDatabaseIfEmpty(db);
      const locations = await db.prepare("SELECT id, name, address, state FROM locations ORDER BY id").all();
      assert.deepEqual(
        locations.map((row) => ({ id: Number(row.id), name: String(row.name), address: String(row.address), state: String(row.state) })),
        [{ id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" }],
      );
      const profiles = await db.prepare("SELECT primary_location_id FROM employee_profiles").all();
      assert.equal(profiles.length, 9);
      assert.ok(profiles.every((row) => Number(row.primary_location_id) === 1));
      const users = await db.prepare("SELECT COUNT(*) AS count FROM users").first();
      assert.equal(Number(users.count), 9);
    `;
    runTsxCheck(code, {
      label: "AC-57 seed idempotency",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-57 bootstrap: fresh production bootstrap creates business, exactly one Digipark Sydney location (id 1), six areas and private manager attached to location 1", () => {
  assertRepoFile("src/lib/bootstrap.ts", "Phase 13 requires src/lib/bootstrap.ts");
  const dir = makeTempDir("harbourline-ac57-bootstrap-");
  try {
    const dbPath = path.join(dir, "bootstrap.sqlite");
    createFreshMigratedDatabaseFile(dbPath);
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { bootstrapProductionManager } = await import("./src/lib/bootstrap.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      const created = await bootstrapProductionManager(db, {
        BOOTSTRAP_MANAGER_EMAIL: "owner@digipark.com.au",
        BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!",
        BOOTSTRAP_MANAGER_FIRST_NAME: "Private",
        BOOTSTRAP_MANAGER_LAST_NAME: "Manager",
      });
      assert.equal(created.created, true);
      const business = await db.prepare("SELECT id, name, timezone, currency, week_start FROM business").all();
      assert.deepEqual(
        business.map((row) => ({ id: Number(row.id), name: String(row.name), timezone: String(row.timezone), currency: String(row.currency), week_start: String(row.week_start) })),
        [{ id: 1, name: "Kestrel Pavilion", timezone: "Australia/Sydney", currency: "AUD", week_start: "monday" }],
      );
      const locations = await db.prepare("SELECT id, name, address, state FROM locations ORDER BY id").all();
      assert.deepEqual(
        locations.map((row) => ({ id: Number(row.id), name: String(row.name), address: String(row.address), state: String(row.state) })),
        [{ id: 1, name: "Digipark Sydney", address: "1 Harbour Esplanade", state: "NSW" }],
        "fresh bootstrap must create exactly one Digipark Sydney location id 1 and no North Quay/second location",
      );
      const areas = await db.prepare("SELECT id, name, colour FROM areas ORDER BY id").all();
      assert.deepEqual(
        areas.map((row) => ({ name: String(row.name), colour: String(row.colour).toLowerCase() })),
        [
          { name: "Manager/Supervisor", colour: "#40406d" },
          { name: "Retail", colour: "#ba4993" },
          { name: "Birthday Party", colour: "#d97706" },
          { name: "Reception and 7D Cinema", colour: "#108f6e" },
          { name: "Guest Experience", colour: "#1f77bc" },
          { name: "7D", colour: "#7c3aed" },
        ],
      );
      const manager = await db
        .prepare(
          "SELECT u.email, u.role, p.primary_location_id, l.name AS location_name, a.name AS area_name FROM users u JOIN employee_profiles p ON p.user_id = u.id JOIN locations l ON l.id = p.primary_location_id JOIN areas a ON a.id = p.area_id",
        )
        .first();
      assert.equal(String(manager.email), "owner@digipark.com.au");
      assert.equal(String(manager.role), "manager");
      assert.equal(Number(manager.primary_location_id), 1, "bootstrap manager must attach to location id 1");
      assert.equal(manager.location_name, "Digipark Sydney");
      assert.equal(manager.area_name, "Manager/Supervisor");
      const userCount = await db.prepare("SELECT COUNT(*) AS count FROM users").first();
      assert.equal(Number(userCount.count), 1, "fresh bootstrap must create exactly the private manager user");
    `;
    runTsxCheck(code, {
      label: "AC-57 fresh bootstrap single Digipark Sydney location",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
  const bootstrapSource = readRepoText("src/lib/bootstrap.ts");
  assert.ok(bootstrapSource.includes("Digipark Sydney"), "bootstrap must seed Digipark Sydney");
  assert.ok(!bootstrapSource.includes("North Quay"), "bootstrap must not create legacy North Quay");
});

function createProvisioningBaseline(dbPath, { locationNames = ["Digipark Sydney"], includeCustom = false } = {}) {
  createFreshMigratedDatabaseFile(dbPath);
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-27T00:00:00.000Z";
    const future = "2030-01-01T00:00:00.000Z";
    db.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").run(
      "Kestrel Pavilion",
      "Australia/Sydney",
      "AUD",
      "monday",
    );
    const locationIds = {};
    for (const name of locationNames) {
      const res = db
        .prepare("INSERT INTO locations (name, address, state) VALUES (?, ?, ?)")
        .run(name, `${name} address`, "NSW");
      locationIds[name] = Number(res.lastInsertRowid);
    }
    if (includeCustom) {
      const res = db
        .prepare("INSERT INTO locations (name, address, state) VALUES (?, ?, ?)")
        .run("Custom Venue", "9 Custom Rd", "VIC");
      locationIds["Custom Venue"] = Number(res.lastInsertRowid);
    }
    const primaryName = locationIds["Digipark Sydney"] ? "Digipark Sydney" : locationNames[0];
    const primaryId = locationIds[primaryName];
    const areaRes = db.prepare("INSERT INTO areas (name, colour) VALUES (?, ?)");
    for (const [name, colour] of [
      ["Manager/Supervisor", "#40406d"],
      ["Retail", "#ba4993"],
      ["Birthday Party", "#d97706"],
      ["Reception and 7D Cinema", "#108f6e"],
      ["Guest Experience", "#1f77bc"],
      ["7D", "#7c3aed"],
    ]) {
      areaRes.run(name, colour);
    }
    const areaRows = db.prepare("SELECT id, name FROM areas ORDER BY id").all();
    const areaIds = new Map(areaRows.map((row) => [String(row.name), Number(row.id)]));
    const insertUser = db.prepare(
      "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    );
    const insertProfile = db.prepare(
      `INSERT INTO employee_profiles
         (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
          primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days)
       VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`,
    );
    const managerRes = insertUser.run("manager01@digipark.com.au", BASELINE_HASH, "manager", now, now);
    insertProfile.run(
      Number(managerRes.lastInsertRowid),
      "Manager",
      "Account",
      "Manager",
      "full-time",
      "2026-12-25",
      primaryId,
      areaIds.get("Manager/Supervisor"),
      0,
      20,
      10,
    );
    const ryanRes = insertUser.run("ryan@digipark.com.au", BASELINE_HASH, "employee", now, now);
    insertProfile.run(
      Number(ryanRes.lastInsertRowid),
      "Ryan",
      "Liang",
      "Ryan",
      "casual",
      "2026-12-21",
      primaryId,
      areaIds.get("Reception and 7D Cinema"),
      3305,
      0,
      0,
    );
    db.prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)",
    ).run("baseline-session-1", Number(managerRes.lastInsertRowid), future, now);
  } finally {
    db.close();
  }
  return dbPath;
}

test("AC-57 provision:staff manifest/preflight requires Digipark Sydney, attaches all 24 accounts to it and refuses legacy two-location baselines", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 13 requires src/lib/provision-staff.ts");
  const dir = makeTempDir("harbourline-ac57-provision-");
  try {
    const manifestCode = `
      import assert from "node:assert/strict";
      const mod = await import("./src/lib/provision-staff.ts");
      assert.equal(Array.isArray(mod.PROVISION_STAFF_MANIFEST), true);
      assert.equal(mod.PROVISION_STAFF_MANIFEST.length, 24, "manifest must keep all 24 accounts");
      assert.ok(
        mod.PROVISION_STAFF_MANIFEST.every((row) => row.location === "Digipark Sydney"),
        "every manifest account must require Digipark Sydney",
      );
      assert.ok(
        !mod.PROVISION_STAFF_MANIFEST.some((row) => row.location === "Kestrel Pavilion" || row.location === "North Quay"),
        "manifest must not require legacy locations",
      );
    `;
    runTsxCheck(manifestCode, { label: "AC-57 provision manifest location baseline" });

    const dbPath = createProvisioningBaseline(path.join(dir, "baseline.sqlite"), { includeCustom: true });
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      const result = await provisionStaffAccounts(db);
      assert.equal(result.total, 24);
      assert.equal(result.managers, 5);
      assert.equal(result.employees, 19);
      const profiles = await db
        .prepare(
          "SELECT p.user_id, p.primary_location_id, l.name AS location_name FROM employee_profiles p JOIN locations l ON l.id = p.primary_location_id ORDER BY p.user_id",
        )
        .all();
      assert.equal(profiles.length, 24, "all 24 accounts must have profiles");
      assert.ok(
        profiles.every((row) => Number(row.primary_location_id) === 1 && String(row.location_name) === "Digipark Sydney"),
        "all 24 accounts must attach to the Digipark Sydney baseline location",
      );
      const locationNames = await db.prepare("SELECT name FROM locations ORDER BY id").all();
      assert.ok(locationNames.some((row) => row.name === "Digipark Sydney"));
      assert.ok(locationNames.some((row) => row.name === "Custom Venue"), "pre-existing custom location must be preserved");
      assert.ok(!locationNames.some((row) => row.name === "Kestrel Pavilion" || row.name === "North Quay"));
    `;
    runTsxCheck(code, {
      label: "AC-57 provision attaches 24 accounts to Digipark Sydney",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 180_000,
    });

    const legacyPath = createProvisioningBaseline(path.join(dir, "legacy.sqlite"), {
      locationNames: ["Kestrel Pavilion", "North Quay"],
    });
    const legacyBefore = new DatabaseSync(legacyPath);
    let legacyUsersBefore;
    try {
      legacyUsersBefore = legacyBefore.prepare("SELECT id, email FROM users ORDER BY id").all();
    } finally {
      legacyBefore.close();
    }
    const legacyCode = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(legacyPath)});
      await assert.rejects(
        provisionStaffAccounts(db),
        /provision|refus|baseline|location|digipark|missing|expected/i,
        "legacy Kestrel Pavilion/North Quay baseline without Digipark Sydney must be refused",
      );
    `;
    runTsxCheck(legacyCode, {
      label: "AC-57 provision refuses legacy two-location baseline",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
    const legacyAfter = new DatabaseSync(legacyPath);
    try {
      assert.deepEqual(
        legacyAfter.prepare("SELECT id, email FROM users ORDER BY id").all(),
        legacyUsersBefore,
        "refused legacy preflight must make zero writes",
      );
    } finally {
      legacyAfter.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
