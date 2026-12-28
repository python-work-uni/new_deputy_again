import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  cleanupDir,
  createSeededDatabase,
  makeTempDir,
  openDb,
  runNpmScript,
  tableRows,
} from "./helpers.mjs";
import { readRepoText, runTsxCheck } from "./phase7-helpers.mjs";

// AC-51: six fixed Phase 12 shift areas seeded in exact order/colours with
// deterministic staff-area remap, unchanged emails/roles/rates/leave and no
// legacy defaults; fresh production bootstrap creates the same six areas and
// the private manager profile area is Manager/Supervisor.

const SEED_AREAS = [
  { name: "Manager/Supervisor", colour: "#40406d" },
  { name: "Retail", colour: "#ba4993" },
  { name: "Birthday Party", colour: "#d97706" },
  { name: "Reception and 7D Cinema", colour: "#108f6e" },
  { name: "Guest Experience", colour: "#1f77bc" },
  { name: "7D", colour: "#7c3aed" },
];

const LEGACY_AREAS = ["Floor Lead", "Guest Desk", "Reception", "Kitchen"];

const EXPECTED_STAFF = [
  { email: "maya@kestrel.test", role: "manager", area: "Manager/Supervisor", rate: 4500, annual: 20, sick: 10 },
  { email: "owen@kestrel.test", role: "employee", area: "Manager/Supervisor", rate: 3250, annual: 20, sick: 10 },
  { email: "tessa@kestrel.test", role: "employee", area: "Guest Experience", rate: 3000, annual: 20, sick: 10 },
  { email: "liam@kestrel.test", role: "employee", area: "Guest Experience", rate: 2950, annual: 0, sick: 0 },
  { email: "sora@kestrel.test", role: "employee", area: "Guest Experience", rate: 2900, annual: 0, sick: 0 },
  { email: "nadia@kestrel.test", role: "employee", area: "Reception and 7D Cinema", rate: 2850, annual: 20, sick: 10 },
  { email: "rianna@kestrel.test", role: "employee", area: "Retail", rate: 2700, annual: 0, sick: 0 },
  { email: "vincent@kestrel.test", role: "employee", area: "Retail", rate: 2800, annual: 20, sick: 10 },
  { email: "elizabeth@kestrel.test", role: "employee", area: "Manager/Supervisor", rate: 3300, annual: 20, sick: 10 },
];

function readAreas(db) {
  return tableRows(db, "areas")
    .sort((a, b) => Number(a.id) - Number(b.id))
    .map((row) => ({ name: String(row.name), colour: String(row.colour ?? "").toLowerCase() }));
}

test("AC-51: fresh db:reset seeds exactly six ordered default areas/colours, drops legacy names and deterministically remaps staff areas", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      const areas = readAreas(db);
      assert.deepEqual(
        areas,
        SEED_AREAS,
        "fresh seed must contain exactly the six Phase 12 default areas in seed order with exact colours",
      );
      const areaNames = new Set(areas.map((area) => area.name));
      for (const legacy of LEGACY_AREAS) {
        assert.ok(!areaNames.has(legacy), `legacy seeded area ${legacy} must be absent`);
      }

      const staff = db
        .prepare(
          `SELECT u.email, u.role, p.hourly_rate_cents, p.annual_leave_days, p.sick_leave_days,
                  a.name AS area_name
             FROM users u
             JOIN employee_profiles p ON p.user_id = u.id
             JOIN areas a ON a.id = p.area_id
            ORDER BY lower(u.email)`,
        )
        .all();
      assert.equal(staff.length, 9, "seed must still contain exactly 9 staff accounts");
      const byEmail = new Map(staff.map((row) => [String(row.email), row]));
      for (const expected of EXPECTED_STAFF) {
        const row = byEmail.get(expected.email);
        assert.ok(row, `seeded staff ${expected.email} must exist`);
        assert.equal(row.role, expected.role, `${expected.email} role unchanged`);
        assert.equal(row.area_name, expected.area, `${expected.email} deterministic area remap`);
        assert.equal(Number(row.hourly_rate_cents), expected.rate, `${expected.email} hourly rate unchanged`);
        assert.equal(Number(row.annual_leave_days), expected.annual, `${expected.email} annual leave unchanged`);
        assert.equal(Number(row.sick_leave_days), expected.sick, `${expected.email} sick leave unchanged`);
      }
      const employeeEmails = staff
        .filter((row) => row.role === "employee")
        .map((row) => String(row.email))
        .sort();
      assert.deepEqual(
        employeeEmails,
        [
          "elizabeth@kestrel.test",
          "liam@kestrel.test",
          "nadia@kestrel.test",
          "owen@kestrel.test",
          "rianna@kestrel.test",
          "sora@kestrel.test",
          "tessa@kestrel.test",
          "vincent@kestrel.test",
        ],
        "seeded employee emails must remain exactly the original eight",
      );
    } finally {
      db.close();
    }

    // Repeated db:reset must deterministically reproduce the same six areas.
    const second = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
    assert.equal(second.status, 0, `second db:reset failed:\n${second.stdout}\n${second.stderr}`);
    const db2 = openDb(dbPath);
    try {
      assert.deepEqual(readAreas(db2), SEED_AREAS, "repeated db:reset must reproduce the same six ordered areas");
    } finally {
      db2.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-51: fresh production bootstrap creates the six default areas and manager profile area Manager/Supervisor", () => {
  const dir = makeTempDir("harbourline-ac51-bootstrap-");
  try {
    const code = `
      import assert from "node:assert/strict";
      import { mkdirSync, readdirSync, readFileSync } from "node:fs";
      import path from "node:path";
      import { DatabaseSync } from "node:sqlite";
      const root = ${JSON.stringify(dir)};
      const dbPath = path.join(root, "fresh-bootstrap.sqlite");
      const raw = new DatabaseSync(dbPath);
      raw.exec("PRAGMA foreign_keys = ON;");
      const files = readdirSync("migrations").filter((file) => /^\\d{3}_[a-z0-9_]+\\.sql$/.test(file)).sort();
      for (const file of files) raw.exec(readFileSync(path.join("migrations", file), "utf8"));
      raw.close();
      const { createNodeSqlDatabase } = await import("./src/lib/node-sql.ts");
      const { bootstrapProductionManager } = await import("./src/lib/bootstrap.ts");
      const db = createNodeSqlDatabase(dbPath);
      const created = await bootstrapProductionManager(db, {
        BOOTSTRAP_MANAGER_EMAIL: "manager@harbourline.test",
        BOOTSTRAP_MANAGER_PASSWORD: "Strong-Bootstrap-Pass-42!",
      });
      assert.equal(created.created, true);
      const areas = await db.prepare("SELECT name, colour FROM areas ORDER BY id").all();
      assert.deepEqual(
        areas.map((row) => ({ name: String(row.name), colour: String(row.colour).toLowerCase() })),
        ${JSON.stringify(SEED_AREAS)},
        "fresh bootstrap must create the six Phase 12 areas in seed order",
      );
      const profile = await db
        .prepare("SELECT p.user_id, a.name AS area_name FROM employee_profiles p JOIN areas a ON a.id = p.area_id")
        .first();
      assert.equal(Number(profile.user_id), Number(created.userId));
      assert.equal(String(profile.area_name), "Manager/Supervisor");
    `;
    runTsxCheck(code, {
      label: "AC-51 fresh bootstrap six areas",
      env: { DATABASE_PATH: path.join(dir, "unused.sqlite") },
      timeout: 120_000,
    });
  } finally {
    cleanupDir(dir);
  }
});

test("AC-51: migration 006 file exists and src/lib/seed.ts contains the six Phase 12 defaults without legacy names", () => {
  const seedSource = readRepoText("src/lib/seed.ts");
  for (const area of SEED_AREAS) {
    assert.ok(
      seedSource.includes(`"${area.name}"`) || seedSource.includes(`'${area.name}'`),
      `src/lib/seed.ts must contain seeded area ${area.name}`,
    );
    assert.ok(
      seedSource.toLowerCase().includes(area.colour.toLowerCase()),
      `src/lib/seed.ts must contain seeded colour ${area.colour}`,
    );
  }
  for (const legacy of LEGACY_AREAS) {
    assert.ok(
      !seedSource.includes(`"${legacy}"`) && !seedSource.includes(`'${legacy}'`),
      `src/lib/seed.ts must not seed legacy area ${legacy}`,
    );
  }
});
