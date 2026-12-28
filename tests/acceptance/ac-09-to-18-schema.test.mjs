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

// AC-9..AC-18 schema groundwork (P2-T1): migration 002_phase2_rostering adds
// rostering/availability/leave/offers/swaps/notifications tables without
// breaking the Phase 1 baseline, and db:reset stays repeatable.

const PHASE2_TABLES = {
  shifts: [
    "id",
    "employee_id",
    "location_id",
    "area_id",
    "work_date",
    "start_time",
    "end_time",
    "break_minutes",
    "notes",
    "status",
    "created_at",
    "updated_at",
  ],
  open_shift_requests: ["id", "shift_id", "employee_id", "status", "created_at", "updated_at"],
  availability_weekly: [
    "id",
    "employee_id",
    "weekday",
    "available",
    "start_time",
    "end_time",
    "created_at",
    "updated_at",
  ],
  availability_date_blocks: ["id", "employee_id", "date", "created_at"],
  leave_requests: [
    "id",
    "employee_id",
    "type",
    "start_date",
    "end_date",
    "reason",
    "status",
    "manager_note",
    "decided_by",
    "decided_at",
    "created_at",
    "updated_at",
  ],
  shift_offers: [
    "id",
    "shift_id",
    "original_employee_id",
    "target_type",
    "target_employee_id",
    "target_location_id",
    "note",
    "status",
    "accepted_by",
    "accepted_at",
    "manager_note",
    "decided_by",
    "decided_at",
    "created_at",
    "updated_at",
  ],
  shift_swaps: [
    "id",
    "requester_shift_id",
    "target_shift_id",
    "requester_id",
    "target_employee_id",
    "note",
    "status",
    "accepted_at",
    "manager_note",
    "decided_by",
    "decided_at",
    "created_at",
    "updated_at",
  ],
  notifications: [
    "id",
    "user_id",
    "type",
    "title",
    "body",
    "entity_type",
    "entity_id",
    "read_at",
    "created_at",
  ],
  timesheet_entries: ["id", "employee_id", "shift_id", "created_at"],
};

test("AC-9..AC-18 schema: migration 002_phase2_rostering creates all Phase 2 tables and required columns", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "migrations");
      const migrationNames = tableRows(db, "migrations").map((row) => String(row.name));
      assert.ok(
        migrationNames.includes("002_phase2_rostering"),
        `migrations must include 002_phase2_rostering (found: ${migrationNames.join(", ")})`,
      );

      for (const [table, requiredColumns] of Object.entries(PHASE2_TABLES)) {
        requireTable(db, table);
        const actual = columns(db, table);
        for (const col of requiredColumns) {
          assert.ok(
            actual.includes(col),
            `table ${table} must have column ${col} (found: ${actual.join(", ")})`,
          );
        }
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-9..AC-18 schema: Phase 2 migration preserves Phase 1 baseline and db:reset remains repeatable", () => {
  const dir = makeTempDir();
  const dbPath = `${dir}/phase2-reset.db`;
  try {
    for (let i = 0; i < 2; i += 1) {
      const result = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
      assert.equal(result.status, 0, `db:reset #${i + 1} failed:\n${result.stdout}\n${result.stderr}`);
    }
    const db = openDb(dbPath);
    try {
      assert.equal(tableRows(db, "business").length, 1);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "employee_profiles").length, 9);
      for (const table of Object.keys(PHASE2_TABLES)) {
        requireTable(db, table);
      }
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
