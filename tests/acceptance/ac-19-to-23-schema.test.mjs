import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanupDir,
  columns,
  createSeededDatabase,
  makeTempDir,
  openDb,
  requireTable,
  runNpmScript,
  tableRows,
} from "./helpers.mjs";

// AC-19..AC-23 schema groundwork (P3-T1): migration 003_phase3_timesheets adds
// clock_sessions/clock_breaks, extends timesheet_entries additively (keeping the
// Phase 2 minimal insert working), enforces one active session/break, and
// preserves the Phase 1/2 baseline + repeatable db:reset.

const PHASE3_NEW_COLUMNS = {
  clock_sessions: [
    "id",
    "employee_id",
    "shift_id",
    "location_id",
    "area_id",
    "started_at",
    "ended_at",
    "notes",
    "created_at",
    "updated_at",
  ],
  clock_breaks: ["id", "clock_session_id", "started_at", "ended_at", "created_at"],
};

const TIMESHEET_ADDED_COLUMNS = [
  "location_id",
  "area_id",
  "work_date",
  "started_at",
  "ended_at",
  "break_minutes",
  "payable_minutes",
  "scheduled_start_at",
  "scheduled_end_at",
  "scheduled_break_minutes",
  "scheduled_payable_minutes",
  "notes",
  "status",
  "rejection_reason",
  "approved_by",
  "approved_at",
  "rejected_by",
  "rejected_at",
  "edited_by",
  "edited_at",
  "resubmitted_at",
  "pay_run_id",
  "source",
  "created_by",
  "updated_at",
];

test("AC-19..AC-23 schema: migration 003_phase3_timesheets creates clock tables and additive timesheet columns", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "migrations");
      const migrationNames = tableRows(db, "migrations").map((row) => String(row.name));
      assert.ok(
        migrationNames.includes("003_phase3_timesheets"),
        `migrations must include 003_phase3_timesheets (found: ${migrationNames.join(", ")})`,
      );
      assert.ok(
        migrationNames.includes("001_phase1_foundation") &&
          migrationNames.includes("002_phase2_rostering"),
        `Phase 1/2 migrations must remain applied (found: ${migrationNames.join(", ")})`,
      );

      for (const [table, requiredColumns] of Object.entries(PHASE3_NEW_COLUMNS)) {
        requireTable(db, table);
        const actual = columns(db, table);
        for (const col of requiredColumns) {
          assert.ok(
            actual.includes(col),
            `table ${table} must have column ${col} (found: ${actual.join(", ")})`,
          );
        }
      }

      requireTable(db, "timesheet_entries");
      const timesheetCols = columns(db, "timesheet_entries");
      for (const col of ["id", "employee_id", "shift_id", "created_at", ...TIMESHEET_ADDED_COLUMNS]) {
        assert.ok(
          timesheetCols.includes(col),
          `timesheet_entries must have column ${col} (found: ${timesheetCols.join(", ")})`,
        );
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-19..AC-23 schema: Phase 3 migration is additive, keeps minimal timesheet inserts working, enforces one active clock session/break and preserves db:reset", () => {
  const dir = makeTempDir();
  const dbPath = `${dir}/phase3-reset.db`;
  try {
    for (let i = 0; i < 2; i += 1) {
      const result = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
      assert.equal(result.status, 0, `db:reset #${i + 1} failed:\n${result.stdout}\n${result.stderr}`);
    }

    const db = openDb(dbPath);
    try {
      // Phase 1/2 baseline intact.
      assert.equal(tableRows(db, "business").length, 1);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "employee_profiles").length, 9);
      requireTable(db, "shifts");
      requireTable(db, "notifications");
      requireTable(db, "clock_sessions");
      requireTable(db, "clock_breaks");

      const employee = db.prepare("SELECT id FROM users WHERE email = 'owen@kestrel.test'").get();
      const manager = db.prepare("SELECT id FROM users WHERE email = 'maya@kestrel.test'").get();
      assert.ok(employee && manager, "seeded owen and maya must exist");
      const employeeId = Number(employee.id);
      const locationId = Number(db.prepare("SELECT id FROM locations LIMIT 1").get().id);
      const areaId = Number(db.prepare("SELECT id FROM areas LIMIT 1").get().id);
      const now = new Date().toISOString();

      // Phase 2 minimal timesheet_entries insert (only employee_id, shift_id, created_at) must work.
      const shiftInsert = db
        .prepare(
          `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                               break_minutes, notes, status, created_at, updated_at)
           VALUES (?, ?, ?, '2028-02-07', '09:00', '17:00', 30, '', 'published', ?, ?)`,
        )
        .run(employeeId, locationId, areaId, now, now);
      const shiftId = Number(shiftInsert.lastInsertRowid);
      assert.doesNotThrow(() => {
        db.prepare(
          "INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (?, ?, ?)",
        ).run(employeeId, shiftId, now);
      });
      const minimal = db
        .prepare("SELECT * FROM timesheet_entries WHERE shift_id = ?")
        .get(shiftId);
      assert.ok(minimal, "minimal timesheet_entries insert must create a row");
      assert.equal(String(minimal.status), "pending");
      assert.equal(Number(minimal.break_minutes), 0);
      assert.equal(String(minimal.notes), "");
      assert.equal(minimal.pay_run_id, null);

      // At most one active clock session per employee.
      const insertSession = db.prepare(
        `INSERT INTO clock_sessions (employee_id, shift_id, location_id, area_id, started_at, ended_at, notes, created_at, updated_at)
         VALUES (?, NULL, ?, ?, ?, NULL, '', ?, ?)`,
      );
      const firstSession = insertSession.run(employeeId, locationId, areaId, now, now, now);
      assert.throws(
        () => insertSession.run(employeeId, locationId, areaId, now, now, now),
        /constraint|unique/i,
        "a second active clock session for the same employee must be rejected by the database",
      );
      db.prepare("UPDATE clock_sessions SET ended_at = ? WHERE id = ?").run(now, Number(firstSession.lastInsertRowid));
      assert.doesNotThrow(() => {
        insertSession.run(employeeId, locationId, areaId, now, now, now);
      }, "a new active session must be allowed after the previous one ended");
      const activeSessions = db
        .prepare("SELECT COUNT(*) AS count FROM clock_sessions WHERE employee_id = ? AND ended_at IS NULL")
        .get(employeeId);
      assert.equal(Number(activeSessions.count), 1);

      // At most one active break per clock session; multiple ended breaks accumulate.
      const session = db
        .prepare("SELECT id FROM clock_sessions WHERE employee_id = ? AND ended_at IS NULL")
        .get(employeeId);
      const sessionId = Number(session.id);
      const insertBreak = db.prepare(
        "INSERT INTO clock_breaks (clock_session_id, started_at, ended_at, created_at) VALUES (?, ?, NULL, ?)",
      );
      const firstBreak = insertBreak.run(sessionId, now, now);
      assert.throws(
        () => insertBreak.run(sessionId, now, now),
        /constraint|unique/i,
        "a second active break for the same clock session must be rejected by the database",
      );
      db.prepare("UPDATE clock_breaks SET ended_at = ? WHERE id = ?").run(now, Number(firstBreak.lastInsertRowid));
      assert.doesNotThrow(() => {
        insertBreak.run(sessionId, now, now);
      }, "a new active break must be allowed after the previous one ended");
      const breaks = tableRows(db, "clock_breaks").filter(
        (row) => Number(row.clock_session_id) === sessionId,
      );
      assert.equal(breaks.length, 2, "clock_breaks must allow multiple breaks per session");
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
