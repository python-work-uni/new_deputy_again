import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { assertScript, cleanupDir, makeTempDir, packageScripts, repoPath } from "./helpers.mjs";
import {
  assertRepoFile,
  cleanCloudflareEnv,
  collectFiles,
  createFreshMigratedDatabaseFile,
  readRepoText,
  runNpm,
  runTsxCheck,
} from "./phase7-helpers.mjs";

// AC-49: deterministic one-time provision-staff manifest/module/CLI for the
// exact 24 Board-approved @digipark.com.au accounts (5 managers / 19
// employees), reusing manager01 -> digipark@ and ryan@, atomic batch,
// preflight baseline validation, second-run/conflict refusal, secret-free
// output and fail-closed remote credentials.

const EXPECTED_MANIFEST = [
  { email: "digipark@digipark.com.au", firstName: "DigiPark", lastName: "", preferredName: "DigiPark", role: "manager", active: true, employmentType: "full-time", location: "Digipark Sydney", area: "Manager/Supervisor", hourlyRateCents: 0, annualLeaveDays: 20, sickLeaveDays: 10, startDate: "2026-12-25", reuseFromEmail: "manager01@digipark.com.au" },
  { email: "elizabeth@digipark.com.au", firstName: "Elizabeth", lastName: "Petrova", preferredName: "Elizabeth", role: "manager", active: true, employmentType: "full-time", location: "Digipark Sydney", area: "Manager/Supervisor", hourlyRateCents: 0, annualLeaveDays: 20, sickLeaveDays: 10, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "jing@digipark.com.au", firstName: "Jing", lastName: "", preferredName: "Jing", role: "manager", active: true, employmentType: "full-time", location: "Digipark Sydney", area: "Manager/Supervisor", hourlyRateCents: 0, annualLeaveDays: 20, sickLeaveDays: 10, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "mark@digipark.com.au", firstName: "Mark", lastName: "", preferredName: "Mark", role: "manager", active: true, employmentType: "full-time", location: "Digipark Sydney", area: "Manager/Supervisor", hourlyRateCents: 0, annualLeaveDays: 20, sickLeaveDays: 10, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "vincent@digipark.com.au", firstName: "Vincent", lastName: "", preferredName: "Vincent", role: "manager", active: true, employmentType: "full-time", location: "Digipark Sydney", area: "Manager/Supervisor", hourlyRateCents: 0, annualLeaveDays: 20, sickLeaveDays: 10, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "aneeza@digipark.com.au", firstName: "Aneeza", lastName: "Jhulia Sanchez Gutierrez", preferredName: "Aneeza", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "ashley@digipark.com.au", firstName: "Ashley", lastName: "Nie", preferredName: "Ashley", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "charleigh@digipark.com.au", firstName: "Charleigh", lastName: "Brennan", preferredName: "Charleigh", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "ching@digipark.com.au", firstName: "Ching", lastName: "Yan Wong", preferredName: "Ching", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "daniel@digipark.com.au", firstName: "Daniel", lastName: "Jessup", preferredName: "Daniel", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "elle@digipark.com.au", firstName: "Elle", lastName: "", preferredName: "Elle", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "gevin@digipark.com.au", firstName: "Gevin", lastName: "Chithiraanjan", preferredName: "Gevin", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "jessica@digipark.com.au", firstName: "Jessica", lastName: "Near", preferredName: "Jessica", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "kashan@digipark.com.au", firstName: "Kashan", lastName: "Ali", preferredName: "Kashan", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "khushi@digipark.com.au", firstName: "Khushi", lastName: "Bhandari", preferredName: "Khushi", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "nina@digipark.com.au", firstName: "Nina", lastName: "Ng", preferredName: "Nina", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "nycie@digipark.com.au", firstName: "Nycie", lastName: "Gracia Dushime", preferredName: "Nycie", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "pau@digipark.com.au", firstName: "Pau", lastName: "Matabang", preferredName: "Pau", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "qingru@digipark.com.au", firstName: "Qingru", lastName: "Xu", preferredName: "Qingru", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "raksha@digipark.com.au", firstName: "Raksha", lastName: "", preferredName: "Raksha", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "rianna@digipark.com.au", firstName: "Rianna", lastName: "Pereira", preferredName: "Rianna", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "ryan@digipark.com.au", firstName: "Ryan", lastName: "Liang", preferredName: "Ryan", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 3305, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-21", reuseFromEmail: "ryan@digipark.com.au" },
  { email: "suhaina@digipark.com.au", firstName: "Suhaina", lastName: "", preferredName: "Suhaina", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
  { email: "zyra@digipark.com.au", firstName: "Zyra", lastName: "", preferredName: "Zyra", role: "employee", active: true, employmentType: "casual", location: "Digipark Sydney", area: "Reception and 7D Cinema", hourlyRateCents: 0, annualLeaveDays: 0, sickLeaveDays: 0, startDate: "2026-12-27", reuseFromEmail: null },
];

const BASELINE_HASH = `scrypt$${"1".repeat(32)}$${"2".repeat(128)}`;

function createBaselineDb(dir, name, options = {}) {
  const dbPath = path.join(dir, name);
  createFreshMigratedDatabaseFile(dbPath);
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    const now = "2026-12-27T00:00:00.000Z";
    const future = "2030-01-01T00:00:00.000Z";
    db.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").run(
      options.businessName ?? "Kestrel Pavilion",
      "Australia/Sydney",
      "AUD",
      "monday",
    );
    const locationNames = options.locationNames ?? ["Digipark Sydney"];
    const locationIds = {};
    for (const nameValue of locationNames) {
      const res = db
        .prepare("INSERT INTO locations (name, address, state) VALUES (?, ?, ?)")
        .run(nameValue, `${nameValue} address`, "NSW");
      locationIds[nameValue] = Number(res.lastInsertRowid);
    }
    const areaNames = options.areaNames ?? ["Manager/Supervisor", "Retail", "Birthday Party", "Reception and 7D Cinema", "Guest Experience", "7D"];
    const areaIds = {};
    for (const nameValue of areaNames) {
      const res = db
        .prepare("INSERT INTO areas (name, colour) VALUES (?, ?)")
        .run(nameValue, "#40406d");
      areaIds[nameValue] = Number(res.lastInsertRowid);
    }
    const primaryLocationName =
      options.primaryLocationName ??
      (locationIds["Digipark Sydney"] !== undefined ? "Digipark Sydney" : "Kestrel Pavilion");
    const primaryLocationId = locationIds[primaryLocationName];
    assert.ok(primaryLocationId, `baseline fixture primary location ${primaryLocationName} must exist`);
    const floorLeadId = areaIds["Manager/Supervisor"];
    const receptionId = areaIds["Reception and 7D Cinema"];

    const insertUser = db.prepare(
      "INSERT INTO users (email, password_hash, role, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)",
    );
    const insertProfile = db.prepare(
      `INSERT INTO employee_profiles (
         user_id, first_name, last_name, preferred_name, phone, employment_type, start_date,
         primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days
       ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertSession = db.prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, ?, ?, NULL, ?)",
    );

    const managerResult = insertUser.run("manager01@digipark.com.au", BASELINE_HASH, "manager", now, now);
    const managerId = Number(managerResult.lastInsertRowid);
    insertProfile.run(
      managerId,
      "Manager",
      "Account",
      "Manager",
      "full-time",
      options.managerStartDate ?? "2026-12-25",
      primaryLocationId,
      floorLeadId,
      0,
      20,
      10,
    );
    const ryanResult = insertUser.run("ryan@digipark.com.au", BASELINE_HASH, "employee", now, now);
    const ryanId = Number(ryanResult.lastInsertRowid);
    insertProfile.run(
      ryanId,
      options.ryanFirstName ?? "Ryan",
      options.ryanLastName ?? "Liang",
      options.ryanPreferredName ?? "Ryan",
      "casual",
      options.ryanStartDate ?? "2026-12-21",
      primaryLocationId,
      receptionId,
      options.ryanRate ?? 3305,
      0,
      0,
    );
    insertSession.run("baseline-manager-session-1", managerId, future, now);
    insertSession.run("baseline-manager-session-2", managerId, future, now);
    insertSession.run("baseline-ryan-session-1", ryanId, future, now);

    if (options.extraUserEmail) {
      const extraResult = insertUser.run(options.extraUserEmail, BASELINE_HASH, "employee", now, now);
      const extraId = Number(extraResult.lastInsertRowid);
      insertProfile.run(extraId, "Extra", "Account", "Extra", "casual", "2026-12-27", primaryLocationId, receptionId, 0, 0, 0);
    }
    if (options.failInsertEmail) {
      db.prepare(
        `CREATE TRIGGER fail_provision_insert BEFORE INSERT ON users
         WHEN NEW.email = '${options.failInsertEmail.replaceAll("'", "''")}'
         BEGIN SELECT RAISE(ABORT, 'simulated provisioning failure'); END`,
      ).run();
    }
  } finally {
    db.close();
  }
  return dbPath;
}

function snapshotDb(dbPath) {
  const db = new DatabaseSync(dbPath);
  try {
    const all = (sql) => db.prepare(sql).all();
    return {
      users: all("SELECT id, email, password_hash, role, active, created_at, updated_at FROM users ORDER BY id"),
      profiles: all(
        "SELECT user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days FROM employee_profiles ORDER BY user_id",
      ),
      sessions: all("SELECT id, token_hash, user_id, expires_at, revoked_at, created_at FROM sessions ORDER BY id"),
    };
  } finally {
    db.close();
  }
}

test("AC-49: provision-staff package script, module manifest, Worker-path isolation and CLI source rules", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 11 requires src/lib/provision-staff.ts");
  assertRepoFile("scripts/provision-staff.ts", "Phase 11 requires scripts/provision-staff.ts");
  assert.equal(
    assertScript("provision:staff"),
    "tsx scripts/provision-staff.ts",
    'package.json must pin "provision:staff": "tsx scripts/provision-staff.ts"',
  );
  const scripts = packageScripts();
  assert.match(
    String(scripts.gate ?? ""),
    /npm run lint[\s\S]*npm run typecheck[\s\S]*npm test[\s\S]*npm run build/,
    "npm run gate must remain intact",
  );

  const moduleSource = readRepoText("src/lib/provision-staff.ts");
  assert.doesNotMatch(
    moduleSource,
    /node:(?:sqlite|fs)|from\s+["']\.\/db["']|from\s+["']\.\/seed["']|\bSEED_PASSWORD\b|\bdemo1234\b|seedDatabaseIfEmpty/,
    "provision-staff module must use portable async SQL and never import Node-only DB/fs or the demo seed",
  );
  assert.ok(moduleSource.includes("Demo1234"), "manifest module must pin the Board-approved Demo1234 password");

  const cliSource = readRepoText("scripts/provision-staff.ts");
  for (const token of [
    "--local",
    "--remote",
    "withLocalD1Database",
    "withRemoteD1Database",
    "provisionStaffAccounts",
  ]) {
    assert.ok(cliSource.includes(token), `provision CLI must support/use ${token}`);
  }
  assert.doesNotMatch(
    cliSource,
    /Demo1234|demo1234|scrypt\$|SEED_PASSWORD|seedDatabaseIfEmpty|from\s+["']\.\.\/src\/lib\/seed["']/,
    "provision CLI must not embed the plaintext password, hashes or the demo seed",
  );

  const workerDb = readRepoText("src/lib/db-worker.ts");
  assert.doesNotMatch(
    workerDb,
    /provision-staff/,
    "Worker DB entry must not import the provisioning module",
  );
  const appFiles = collectFiles(repoPath("src/app")).filter((file) => /\.(?:ts|tsx|mjs)$/.test(file));
  for (const file of appFiles) {
    const text = readRepoText(path.relative(repoPath("."), file));
    assert.doesNotMatch(
      text,
      /provision-staff/,
      `${path.relative(repoPath("."), file)} must not import provisioning tooling on the Worker/runtime path`,
    );
  }

  const manifestCode = `
    import assert from "node:assert/strict";
    const mod = await import("./src/lib/provision-staff.ts");
    assert.equal(mod.PROVISION_STAFF_PASSWORD, "Demo1234");
    assert.equal(Array.isArray(mod.PROVISION_STAFF_MANIFEST), true);
    assert.equal(typeof mod.provisionStaffAccounts, "function");
    const expected = ${JSON.stringify(EXPECTED_MANIFEST)};
    const byEmail = (a, b) => a.email.localeCompare(b.email);
    assert.equal(mod.PROVISION_STAFF_MANIFEST.length, 24, "manifest must contain exactly 24 accounts");
    assert.deepEqual(
      [...mod.PROVISION_STAFF_MANIFEST].sort(byEmail),
      [...expected].sort(byEmail),
      "manifest must match the exact RYA-78 24-account list and fields",
    );
    assert.equal(expected.filter((row) => row.role === "manager").length, 5);
    assert.equal(expected.filter((row) => row.role === "employee").length, 19);
    assert.equal(new Set(expected.map((row) => row.email)).size, 24);
    assert.equal(new Set(expected.map((row) => row.firstName)).size, 24);
  `;
  runTsxCheck(manifestCode, { label: "AC-49 provision manifest contract" });
});

test("AC-49: simulated production baseline provisions exactly 24 active accounts, distinct Demo1234 hashes, revokes sessions and refuses second runs", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 11 requires src/lib/provision-staff.ts");
  const dir = makeTempDir("harbourline-ac49-provision-");
  try {
    const dbPath = createBaselineDb(dir, "production-baseline.sqlite");
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { verifyPassword, hashPassword } = await import("./src/lib/password.ts");
      const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
      const SCRYPT = /^scrypt\\$[0-9a-f]{32}\\$[0-9a-f]{128}$/;
      const expected = ${JSON.stringify(EXPECTED_MANIFEST)};
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});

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
        "provision result summary must match 24/5/19/22/2",
      );
      const safeResult = JSON.stringify(result);
      assert.doesNotMatch(safeResult, /Demo1234|demo1234|scrypt\\$|password_hash|token_hash/i, "result must not expose passwords or hashes");

      const users = await db.prepare("SELECT COUNT(*) AS count FROM users").first();
      const profiles = await db.prepare("SELECT COUNT(*) AS count FROM employee_profiles").first();
      assert.equal(Number(users.count), 24, "provisioning must leave exactly 24 users");
      assert.equal(Number(profiles.count), 24, "provisioning must leave exactly 24 profiles");

      const rows = await db
        .prepare(
          "SELECT u.id, u.email, u.password_hash, u.role, u.active, p.first_name, p.last_name, p.preferred_name, p.employment_type, p.start_date, p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days, l.name AS location_name, a.name AS area_name FROM users u JOIN employee_profiles p ON p.user_id = u.id JOIN locations l ON l.id = p.primary_location_id JOIN areas a ON a.id = p.area_id ORDER BY lower(u.email)",
        )
        .all();
      assert.equal(rows.length, 24, "every user must have a joined profile/location/area");
      const expectedRows = [...expected]
        .sort((a, b) => a.email.localeCompare(b.email))
        .map((entry) => ({
          email: entry.email,
          role: entry.role,
          active: 1,
          first_name: entry.firstName,
          last_name: entry.lastName,
          preferred_name: entry.preferredName,
          employment_type: entry.employmentType,
          start_date: entry.startDate,
          hourly_rate_cents: entry.hourlyRateCents,
          annual_leave_days: entry.annualLeaveDays,
          sick_leave_days: entry.sickLeaveDays,
          location_name: entry.location,
          area_name: entry.area,
        }));
      const actualRows = rows.map((row) => ({
        email: String(row.email),
        role: String(row.role),
        active: Number(row.active),
        first_name: String(row.first_name),
        last_name: String(row.last_name),
        preferred_name: String(row.preferred_name),
        employment_type: String(row.employment_type),
        start_date: String(row.start_date),
        hourly_rate_cents: Number(row.hourly_rate_cents),
        annual_leave_days: Number(row.annual_leave_days),
        sick_leave_days: Number(row.sick_leave_days),
        location_name: String(row.location_name),
        area_name: String(row.area_name),
      }));
      assert.deepEqual(actualRows, expectedRows, "provisioned users/profiles must match the exact manifest state");
      assert.equal(rows.filter((row) => String(row.role) === "manager").length, 5);
      assert.equal(rows.filter((row) => String(row.role) === "employee").length, 19);
      assert.ok(rows.every((row) => Number(row.active) === 1), "all 24 accounts must be active");
      assert.ok(!rows.some((row) => String(row.email).toLowerCase() === "manager01@digipark.com.au"), "old manager01 email must be gone");
      assert.ok(rows.some((row) => row.email === "digipark@digipark.com.au" && row.first_name === "DigiPark" && row.last_name === "" && row.preferred_name === "DigiPark"));
      assert.ok(rows.some((row) => row.email === "ryan@digipark.com.au" && row.first_name === "Ryan" && row.last_name === "Liang" && row.preferred_name === "Ryan"));

      const hashes = rows.map((row) => String(row.password_hash));
      assert.equal(new Set(hashes).size, 24, "all 24 accounts must have distinct salted hashes");
      for (const row of rows) {
        const hash = String(row.password_hash);
        assert.match(hash, SCRYPT, "password must be stored as salted scrypt: " + row.email);
        assert.equal(verifyPassword("Demo1234", hash), true, "Demo1234 must verify for " + row.email);
        assert.equal(verifyPassword("demo1234", hash), false, "lowercase demo1234 must not verify for " + row.email);
        assert.ok(!hash.includes("Demo1234"), "hash must not contain plaintext password");
      }

      const sessionRows = await db.prepare("SELECT revoked_at FROM sessions ORDER BY id").all();
      assert.equal(sessionRows.length, 3, "baseline sessions must remain recorded");
      assert.ok(sessionRows.every((row) => row.revoked_at !== null && String(row.revoked_at).length > 0), "all pre-existing sessions must be revoked");
      const activeSessions = await db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE revoked_at IS NULL").first();
      assert.equal(Number(activeSessions.count), 0);

      const dump = async () =>
        JSON.stringify({
          users: await db.prepare("SELECT id, email, password_hash, role, active, created_at, updated_at FROM users ORDER BY id").all(),
          profiles: await db.prepare("SELECT * FROM employee_profiles ORDER BY user_id").all(),
          sessions: await db.prepare("SELECT id, token_hash, user_id, expires_at, revoked_at, created_at FROM sessions ORDER BY id").all(),
        });
      const beforeSecond = await dump();
      await assert.rejects(provisionStaffAccounts(db), /provision|refus|already|second|baseline|conflict|expected|existing/i, "second provisioning run must refuse");
      assert.equal(await dump(), beforeSecond, "second run refusal must make zero row changes");

      // Even after a user later changes email/password, re-running must refuse and never reset changes.
      const changedHash = hashPassword("ChangedPass456");
      await db.prepare("UPDATE users SET email = ?, password_hash = ?, updated_at = ? WHERE email = ?").bind("elle.changed@digipark.com.au", changedHash, new Date().toISOString(), "elle@digipark.com.au").run();
      const beforeChangedRerun = await dump();
      await assert.rejects(provisionStaffAccounts(db), /provision|refus|already|second|baseline|conflict|expected|existing/i, "re-run after credential change must still refuse");
      assert.equal(await dump(), beforeChangedRerun, "refused re-run must not reset later changed credentials");
      const changedRow = await db.prepare("SELECT email, password_hash FROM users WHERE email = ?").bind("elle.changed@digipark.com.au").first();
      assert.ok(changedRow, "changed email must be preserved");
      assert.equal(String(changedRow.password_hash), changedHash);
      assert.equal(verifyPassword("ChangedPass456", String(changedRow.password_hash)), true);
    `;
    runTsxCheck(code, { label: "AC-49 production baseline provisioning", env: { DATABASE_PATH: path.join(dir, "unused.sqlite") }, timeout: 180_000 });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-49: preflight rejects drifted baselines and conflicting target emails without any writes", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 11 requires src/lib/provision-staff.ts");
  const dir = makeTempDir("harbourline-ac49-preflight-");
  try {
    const scenarios = [
      { name: "conflict-elle.sqlite", options: { extraUserEmail: "elle@digipark.com.au" }, pattern: /provision|refus|already|baseline|conflict|expected|existing|target/i },
      { name: "conflict-digipark.sqlite", options: { extraUserEmail: "digipark@digipark.com.au" }, pattern: /provision|refus|already|baseline|conflict|expected|existing|target/i },
      { name: "drifted-manager-start.sqlite", options: { managerStartDate: "2026-01-01" }, pattern: /provision|refus|baseline|expected|invalid|manager|start|preflight/i },
      { name: "drifted-business.sqlite", options: { businessName: "Other Business" }, pattern: /provision|refus|baseline|expected|invalid|business|kestrel|preflight/i },
      { name: "missing-area.sqlite", options: { areaNames: ["Manager/Supervisor", "Retail", "Birthday Party", "Reception and 7D Cinema", "Guest Experience"] }, pattern: /provision|refus|baseline|expected|invalid|area|7d|missing|preflight/i },
      { name: "drifted-ryan.sqlite", options: { ryanFirstName: "NotRyan" }, pattern: /provision|refus|baseline|expected|invalid|ryan|profile|preflight/i },
      {
        name: "legacy-two-location-baseline.sqlite",
        options: {
          locationNames: ["Kestrel Pavilion", "North Quay"],
          primaryLocationName: "Kestrel Pavilion",
        },
        pattern: /provision|refus|baseline|expected|invalid|location|digipark|missing|preflight/i,
      },
    ];
    for (const scenario of scenarios) {
      const dbPath = createBaselineDb(dir, scenario.name, scenario.options);
      const before = snapshotDb(dbPath);
      const code = `
        import assert from "node:assert/strict";
        const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
        const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
        const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
        await assert.rejects(
          provisionStaffAccounts(db),
          new RegExp(${JSON.stringify(scenario.pattern.source)}, ${JSON.stringify(scenario.pattern.flags)}),
          "baseline/conflict preflight must refuse provisioning",
        );
      `;
      runTsxCheck(code, {
        label: `AC-49 preflight refusal (${scenario.name})`,
        env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
        timeout: 120_000,
      });
      assert.deepEqual(
        snapshotDb(dbPath),
        before,
        `preflight refusal (${scenario.name}) must leave users/profiles/sessions unchanged`,
      );
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-49: provisioning uses one atomic batch and rolls back completely on a mid-batch constraint failure", () => {
  assertRepoFile("src/lib/provision-staff.ts", "Phase 11 requires src/lib/provision-staff.ts");
  const dir = makeTempDir("harbourline-ac49-atomic-");
  try {
    const dbPath = createBaselineDb(dir, "rollback.sqlite", { failInsertEmail: "zyra@digipark.com.au" });
    const before = snapshotDb(dbPath);
    const code = `
      import assert from "node:assert/strict";
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { provisionStaffAccounts } = await import("./src/lib/provision-staff.ts");
      const db = createNodeSqlDatabase(${JSON.stringify(dbPath)});
      await assert.rejects(
        provisionStaffAccounts(db),
        /simulated provisioning failure|abort|constraint/i,
        "provisioning must surface the batch failure",
      );
    `;
    runTsxCheck(code, {
      label: "AC-49 atomic rollback",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
    assert.deepEqual(
      snapshotDb(dbPath),
      before,
      "failed provisioning batch must roll back every user/profile/session change",
    );
    const raw = new DatabaseSync(dbPath);
    try {
      const manager = raw.prepare("SELECT email FROM users WHERE id = 1").get();
      assert.equal(String(manager.email), "manager01@digipark.com.au", "manager01 must remain unchanged after rollback");
      const activeSessions = raw.prepare("SELECT COUNT(*) AS count FROM sessions WHERE revoked_at IS NULL").get();
      assert.equal(Number(activeSessions.count), 3, "baseline sessions must stay active after rollback");
    } finally {
      raw.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-49: provisioning CLI validates target args, fails closed on remote credentials, is secret-free and provisions isolated local D1", () => {
  assertRepoFile("scripts/provision-staff.ts", "Phase 11 requires scripts/provision-staff.ts");
  assertScript("provision:staff");
  const dir = makeTempDir("harbourline-ac49-cli-");
  const cleanEnv = cleanCloudflareEnv();
  const fakeToken = "cf-secret-token-do-not-print-123456";
  const fakeAccount = "cf-account-do-not-print-987654";
  const assertNoSecrets = (result, label) => {
    const combined = `${result.stdout}\n${result.stderr}`;
    assert.doesNotMatch(combined, /Demo1234|demo1234|scrypt\$[0-9a-f]|password_hash|token_hash/i, `${label} must not print passwords/hashes`);
    assert.ok(!combined.includes(fakeToken), `${label} must not print CLOUDFLARE_API_TOKEN`);
    assert.ok(!combined.includes(fakeAccount), `${label} must not print CLOUDFLARE_ACCOUNT_ID`);
  };
  try {
    for (const [args, label] of [
      [["run", "provision:staff"], "no target"],
      [["run", "provision:staff", "--", "--local", "--remote"], "both targets"],
      [["run", "provision:staff", "--", "--unknown"], "unknown target"],
    ]) {
      const result = runNpm(args, { env: cleanEnv, timeout: 60_000 });
      assert.notEqual(result.status, 0, `${label}: CLI must exit non-zero`);
      assert.match(`${result.stdout}\n${result.stderr}`, /--local|--remote|usage|exactly one/i, `${label}: CLI must explain exactly one target`);
      assertNoSecrets(result, label);
    }

    const missingBoth = runNpm(["run", "provision:staff", "--", "--remote"], { env: cleanEnv, timeout: 60_000 });
    assert.notEqual(missingBoth.status, 0, "remote provisioning must fail closed without Cloudflare env");
    const missingBothText = `${missingBoth.stdout}\n${missingBoth.stderr}`;
    assert.match(missingBothText, /CLOUDFLARE_API_TOKEN/, "remote failure must name CLOUDFLARE_API_TOKEN");
    assert.match(missingBothText, /CLOUDFLARE_ACCOUNT_ID/, "remote failure must name CLOUDFLARE_ACCOUNT_ID");
    assertNoSecrets(missingBoth, "remote missing both creds");

    for (const [env, label] of [
      [{ ...cleanEnv, CLOUDFLARE_API_TOKEN: fakeToken }, "remote missing account id"],
      [{ ...cleanEnv, CLOUDFLARE_ACCOUNT_ID: fakeAccount }, "remote missing api token"],
    ]) {
      const result = runNpm(["run", "provision:staff", "--", "--remote"], { env, timeout: 60_000 });
      assert.notEqual(result.status, 0, `${label}: remote provisioning must fail closed`);
      assertNoSecrets(result, label);
    }

    const stateDir = path.join(dir, "worker-state");
    mkdirSync(stateDir, { recursive: true });
    const stateEnv = { ...cleanEnv, HARBOURLINE_WORKER_STATE_DIR: stateDir };
    const migrate = runNpm(["run", "db:migrate:local"], { env: stateEnv, timeout: 120_000 });
    assert.equal(migrate.status, 0, `db:migrate:local failed:\n${migrate.stdout}\n${migrate.stderr}`);

    const baselineCode = `
      import assert from "node:assert/strict";
      const { withLocalD1Database } = await import("./scripts/local-d1.ts");
      const hash = ${JSON.stringify(BASELINE_HASH)};
      const now = "2026-12-27T00:00:00.000Z";
      const future = "2030-01-01T00:00:00.000Z";
      await withLocalD1Database(async (db) => {
        await db.batch([
          db.prepare("INSERT INTO business (id, name, timezone, currency, week_start) VALUES (1, ?, ?, ?, ?)").bind("Kestrel Pavilion", "Australia/Sydney", "AUD", "monday"),
          db.prepare("INSERT INTO locations (id, name, address, state) VALUES (1, ?, ?, ?)").bind("Digipark Sydney", "1 Harbour Esplanade", "NSW"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (1, ?, ?)").bind("Manager/Supervisor", "#40406d"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (2, ?, ?)").bind("Retail", "#ba4993"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (3, ?, ?)").bind("Birthday Party", "#d97706"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (4, ?, ?)").bind("Reception and 7D Cinema", "#108f6e"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (5, ?, ?)").bind("Guest Experience", "#1f77bc"),
          db.prepare("INSERT INTO areas (id, name, colour) VALUES (6, ?, ?)").bind("7D", "#7c3aed"),
          db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (1, ?, ?, 'manager', 1, ?, ?)").bind("manager01@digipark.com.au", hash, now, now),
          db.prepare("INSERT INTO users (id, email, password_hash, role, active, created_at, updated_at) VALUES (2, ?, ?, 'employee', 1, ?, ?)").bind("ryan@digipark.com.au", hash, now, now),
          db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (1, 'Manager', 'Account', 'Manager', '', 'full-time', '2026-12-25', 1, 1, 0, 20, 10)"),
          db.prepare("INSERT INTO employee_profiles (user_id, first_name, last_name, preferred_name, phone, employment_type, start_date, primary_location_id, area_id, hourly_rate_cents, annual_leave_days, sick_leave_days) VALUES (2, 'Ryan', 'Liang', 'Ryan', '', 'casual', '2026-12-21', 1, 4, 3305, 0, 0)"),
          db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 1, ?, NULL, ?)").bind("local-m1", future, now),
          db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, revoked_at, created_at) VALUES (?, 2, ?, NULL, ?)").bind("local-r1", future, now),
        ]);
      });
    `;
    runTsxCheck(baselineCode, {
      label: "AC-49 local D1 baseline setup",
      env: stateEnv,
      timeout: 120_000,
    });

    const localEnv = { ...stateEnv, CLOUDFLARE_API_TOKEN: fakeToken, CLOUDFLARE_ACCOUNT_ID: fakeAccount };
    const localRun = runNpm(["run", "provision:staff", "--", "--local"], { env: localEnv, timeout: 180_000 });
    assert.equal(localRun.status, 0, `provision:staff --local failed:\n${localRun.stdout}\n${localRun.stderr}`);
    const localOutput = `${localRun.stdout}\n${localRun.stderr}`;
    assert.match(localOutput, /24/, "CLI summary must report 24 accounts");
    assert.match(localOutput, /manager/i, "CLI summary must report manager count");
    assert.match(localOutput, /employee/i, "CLI summary must report employee count");
    assertNoSecrets(localRun, "local provisioning output");
    assert.doesNotMatch(localOutput, /[0-9a-f]{128}/i, "CLI output must not print a scrypt derived-key hash");

    const verifyCode = `
      import assert from "node:assert/strict";
      const { withLocalD1Database } = await import("./scripts/local-d1.ts");
      const { verifyPassword } = await import("./src/lib/password.ts");
      await withLocalD1Database(async (db) => {
        const rows = await db.prepare("SELECT u.email, u.role, u.active, u.password_hash, p.first_name, p.last_name FROM users u JOIN employee_profiles p ON p.user_id = u.id ORDER BY lower(u.email)").all();
        assert.equal(rows.length, 24, "local D1 provisioning must leave exactly 24 users/profiles");
        assert.equal(rows.filter((row) => String(row.role) === "manager").length, 5);
        assert.equal(rows.filter((row) => String(row.role) === "employee").length, 19);
        assert.ok(rows.every((row) => Number(row.active) === 1));
        assert.ok(!rows.some((row) => String(row.email).toLowerCase() === "manager01@digipark.com.au"));
        assert.ok(rows.some((row) => row.email === "digipark@digipark.com.au" && row.first_name === "DigiPark" && row.last_name === ""));
        const locationRows = await db.prepare("SELECT id, name FROM locations ORDER BY id").all();
        assert.deepEqual(
          locationRows.map((row) => ({ id: Number(row.id), name: String(row.name) })),
          [{ id: 1, name: "Digipark Sydney" }],
          "local D1 provisioning must attach all 24 accounts to the single Digipark Sydney baseline location",
        );
        const locationCounts = await db.prepare("SELECT primary_location_id, COUNT(*) AS count FROM employee_profiles GROUP BY primary_location_id").all();
        assert.deepEqual(
          locationCounts.map((row) => ({ locationId: Number(row.primary_location_id), count: Number(row.count) })),
          [{ locationId: 1, count: 24 }],
        );
        const hashes = rows.map((row) => String(row.password_hash));
        assert.equal(new Set(hashes).size, 24);
        for (const hash of hashes) assert.equal(verifyPassword("Demo1234", hash), true);
        const active = await db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE revoked_at IS NULL").first();
        assert.equal(Number(active.count), 0, "local CLI provisioning must revoke pre-existing sessions");
      });
    `;
    runTsxCheck(verifyCode, {
      label: "AC-49 local D1 verification",
      env: stateEnv,
      timeout: 120_000,
    });

    const secondRun = runNpm(["run", "provision:staff", "--", "--local"], { env: localEnv, timeout: 180_000 });
    assert.notEqual(secondRun.status, 0, "second local CLI run must refuse");
    assert.match(`${secondRun.stdout}\n${secondRun.stderr}`, /provision|refus|already|second|baseline|conflict|expected|existing/i);
    assertNoSecrets(secondRun, "second local run output");
  } finally {
    cleanupDir(dir);
  }
});
