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

// AC-24..AC-28 schema groundwork (P4-T1): migration 004_phase4_payroll adds
// payroll settings, seeded NSW public holidays, seeded 2025-26 tax brackets +
// Medicare levy, pay runs, adjustments, payslips and snapshot lines, while
// keeping Phase 1-3 schema/seed/minimal inserts intact and repeatable.

const NSW_2026_HOLIDAYS = {
  "2026-01-01": /new year/i,
  "2026-01-26": /australia day/i,
  "2026-04-03": /good friday/i,
  "2026-04-04": /easter saturday/i,
  "2026-04-05": /easter sunday/i,
  "2026-04-06": /easter monday/i,
  "2026-04-25": /anzac/i,
  "2026-06-08": /king'?s birthday/i,
  "2026-10-05": /labour day/i,
  "2026-12-25": /christmas/i,
  "2026-12-26": /boxing/i,
};

const EXPECTED_BRACKETS = [
  [0, 1820000, 0, 0],
  [1820000, 4500000, 0, 1600],
  [4500000, 13500000, 428800, 3000],
  [13500000, 19000000, 3128800, 3700],
  [19000000, null, 5163800, 4500],
];

const REQUIRED_COLUMNS = {
  payroll_settings: [
    "id",
    "super_rate_bps",
    "overtime_threshold_minutes",
    "overtime_multiplier_bps",
    "weekday_multiplier_bps",
    "saturday_multiplier_bps",
    "sunday_multiplier_bps",
    "public_holiday_multiplier_bps",
    "medicare_levy_bps",
    "updated_at",
  ],
  public_holidays: ["id", "date", "name", "created_at", "updated_at"],
  tax_brackets: [
    "id",
    "tax_year",
    "lower_bound_cents",
    "upper_bound_cents",
    "base_tax_cents",
    "rate_bps",
    "created_at",
    "updated_at",
  ],
  pay_runs: [
    "id",
    "period_start",
    "period_end",
    "status",
    "run_number",
    "period_days",
    "created_by",
    "created_at",
    "updated_at",
    "finalised_by",
    "finalised_at",
    "settings_snapshot",
    "totals_snapshot",
  ],
  pay_run_adjustments: [
    "id",
    "pay_run_id",
    "employee_id",
    "type",
    "label",
    "amount_cents",
    "created_by",
    "created_at",
    "updated_at",
  ],
  payslips: [
    "id",
    "pay_run_id",
    "employee_id",
    "pay_period_start",
    "pay_period_end",
    "run_number",
    "ordinary_minutes",
    "overtime_minutes",
    "hourly_rate_cents",
    "ordinary_pay_cents",
    "overtime_pay_cents",
    "allowances_cents",
    "deductions_cents",
    "gross_cents",
    "taxable_gross_cents",
    "super_cents",
    "payg_cents",
    "net_cents",
    "created_at",
  ],
  payslip_lines: [
    "id",
    "payslip_id",
    "line_order",
    "line_type",
    "work_date",
    "day_type",
    "minutes",
    "hourly_rate_cents",
    "day_multiplier_bps",
    "overtime_multiplier_bps",
    "amount_cents",
    "description",
  ],
};

test("AC-24..AC-28 schema: migration 004_phase4_payroll creates payroll tables and seeds settings, NSW holidays and 2025-26 tax brackets", () => {
  const { dir, dbPath } = createSeededDatabase();
  try {
    const db = openDb(dbPath);
    try {
      requireTable(db, "migrations");
      const migrationNames = tableRows(db, "migrations").map((row) => String(row.name));
      assert.ok(
        migrationNames.includes("004_phase4_payroll"),
        `migrations must include 004_phase4_payroll (found: ${migrationNames.join(", ")})`,
      );
      for (const prior of [
        "001_phase1_foundation",
        "002_phase2_rostering",
        "003_phase3_timesheets",
      ]) {
        assert.ok(
          migrationNames.includes(prior),
          `Phase 1-3 migration ${prior} must remain applied (found: ${migrationNames.join(", ")})`,
        );
      }

      for (const [table, requiredColumns] of Object.entries(REQUIRED_COLUMNS)) {
        requireTable(db, table);
        const actual = columns(db, table);
        for (const col of requiredColumns) {
          assert.ok(
            actual.includes(col),
            `table ${table} must have column ${col} (found: ${actual.join(", ")})`,
          );
        }
      }

      // Phase 1-3 baseline intact (AC-57: single Digipark Sydney baseline location).
      assert.equal(tableRows(db, "business").length, 1);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "employee_profiles").length, 9);
      requireTable(db, "clock_sessions");
      requireTable(db, "clock_breaks");
      requireTable(db, "timesheet_entries");

      // pay_run_id remains a nullable lock hook on timesheet_entries.
      const timesheetCols = columns(db, "timesheet_entries");
      for (const col of [
        "id",
        "employee_id",
        "shift_id",
        "created_at",
        "status",
        "pay_run_id",
        "work_date",
        "started_at",
        "ended_at",
        "break_minutes",
        "payable_minutes",
      ]) {
        assert.ok(
          timesheetCols.includes(col),
          `timesheet_entries must retain column ${col} (found: ${timesheetCols.join(", ")})`,
        );
      }

      // Seeded single-row payroll settings with exact integer defaults.
      const settingsRows = tableRows(db, "payroll_settings");
      assert.equal(settingsRows.length, 1, "payroll_settings must seed exactly one config row");
      const settings = settingsRows[0];
      assert.equal(Number(settings.id), 1);
      assert.equal(Number(settings.super_rate_bps), 1200);
      assert.equal(Number(settings.overtime_threshold_minutes), 480);
      assert.equal(Number(settings.overtime_multiplier_bps), 15000);
      assert.equal(Number(settings.weekday_multiplier_bps), 10000);
      assert.equal(Number(settings.saturday_multiplier_bps), 12500);
      assert.equal(Number(settings.sunday_multiplier_bps), 15000);
      assert.equal(Number(settings.public_holiday_multiplier_bps), 25000);
      assert.equal(Number(settings.medicare_levy_bps), 200);
      for (const col of [
        "super_rate_bps",
        "overtime_threshold_minutes",
        "overtime_multiplier_bps",
        "weekday_multiplier_bps",
        "saturday_multiplier_bps",
        "sunday_multiplier_bps",
        "public_holiday_multiplier_bps",
        "medicare_levy_bps",
      ]) {
        assert.ok(Number.isInteger(Number(settings[col])), `${col} must be an integer`);
      }

      // Seeded deterministic NSW 2026 public holidays.
      const holidays = tableRows(db, "public_holidays");
      assert.ok(holidays.length >= 11, `expected at least 11 seeded NSW holidays, found ${holidays.length}`);
      const dates = holidays.map((row) => String(row.date));
      assert.equal(new Set(dates).size, dates.length, "public_holidays.date must be unique");
      for (const [date, pattern] of Object.entries(NSW_2026_HOLIDAYS)) {
        const holiday = holidays.find((row) => String(row.date) === date);
        assert.ok(holiday, `seeded NSW public holiday ${date} must exist`);
        assert.match(String(holiday.name), pattern, `holiday ${date} name should describe the holiday`);
      }
      assert.throws(
        () =>
          db
            .prepare(
              "INSERT INTO public_holidays (date, name, created_at, updated_at) VALUES (?, ?, ?, ?)",
            )
            .run("2026-01-01", "Duplicate", new Date().toISOString(), new Date().toISOString()),
        /constraint|unique/i,
        "duplicate public holiday date must be rejected by a UNIQUE constraint",
      );

      // Seeded 2025-26 resident tax brackets.
      const bracketRows = db
        .prepare("SELECT * FROM tax_brackets WHERE tax_year = '2025-26' ORDER BY lower_bound_cents ASC")
        .all();
      assert.equal(bracketRows.length, 5, "expected five seeded 2025-26 resident tax brackets");
      EXPECTED_BRACKETS.forEach(([lower, upper, base, rate], index) => {
        const row = bracketRows[index];
        assert.equal(Number(row.lower_bound_cents), lower, `bracket ${index} lower bound`);
        assert.equal(
          row.upper_bound_cents === null ? null : Number(row.upper_bound_cents),
          upper,
          `bracket ${index} upper bound`,
        );
        assert.equal(Number(row.base_tax_cents), base, `bracket ${index} base tax`);
        assert.equal(Number(row.rate_bps), rate, `bracket ${index} rate bps`);
      });

      // Minimal Phase 2 timesheet insert still works and defaults pay_run_id to NULL.
      const employee = db.prepare("SELECT id FROM users WHERE email = 'owen@kestrel.test'").get();
      const location = db.prepare("SELECT id FROM locations LIMIT 1").get();
      const area = db.prepare("SELECT id FROM areas LIMIT 1").get();
      assert.ok(employee && location && area);
      const now = new Date().toISOString();
      const shiftInsert = db
        .prepare(
          `INSERT INTO shifts (employee_id, location_id, area_id, work_date, start_time, end_time,
                               break_minutes, notes, status, created_at, updated_at)
           VALUES (?, ?, ?, '2029-01-08', '09:00', '17:00', 30, '', 'published', ?, ?)`,
        )
        .run(Number(employee.id), Number(location.id), Number(area.id), now, now);
      const shiftId = Number(shiftInsert.lastInsertRowid);
      const entryInsert = db
        .prepare("INSERT INTO timesheet_entries (employee_id, shift_id, created_at) VALUES (?, ?, ?)")
        .run(Number(employee.id), shiftId, now);
      const entry = db
        .prepare("SELECT * FROM timesheet_entries WHERE id = ?")
        .get(Number(entryInsert.lastInsertRowid));
      assert.ok(entry, "minimal Phase 2 insert must still create a timesheet row");
      assert.equal(entry.status, "pending");
      assert.equal(entry.pay_run_id, null, "pay_run_id must default to NULL");
      assert.equal(Number(entry.break_minutes), 0);

      // Pay run / adjustment / payslip constraints and cascades.
      db.exec("PRAGMA foreign_keys = ON;");
      const manager = db.prepare("SELECT id FROM users WHERE email = 'maya@kestrel.test'").get();
      const managerId = Number(manager.id);
      const employeeId = Number(employee.id);
      const insertRun = db.prepare(
        `INSERT INTO pay_runs (period_start, period_end, status, run_number, period_days,
                               created_by, created_at, updated_at)
         VALUES (?, ?, 'finalised', ?, 7, ?, ?, ?)`,
      );
      const run1 = Number(insertRun.run("2029-01-08", "2029-01-14", 1, managerId, now, now).lastInsertRowid);
      assert.throws(
        () => insertRun.run("2029-01-15", "2029-01-21", 1, managerId, now, now),
        /constraint|unique/i,
        "duplicate run_number must be rejected by a UNIQUE constraint",
      );
      assert.doesNotThrow(() => {
        insertRun.run("2029-01-15", "2029-01-21", null, managerId, now, now);
      });

      const insertAdjustment = db.prepare(
        `INSERT INTO pay_run_adjustments (pay_run_id, employee_id, type, label, amount_cents,
                                          created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      assert.throws(
        () => insertAdjustment.run(run1, employeeId, "allowance", "Bad", 0, managerId, now, now),
        /constraint/i,
        "adjustment amount_cents must be positive",
      );
      const adjustmentId = Number(
        insertAdjustment.run(run1, employeeId, "allowance", "Meal allowance", 5000, managerId, now, now)
          .lastInsertRowid,
      );
      assert.ok(adjustmentId > 0);

      const insertPayslip = db.prepare(
        `INSERT INTO payslips (pay_run_id, employee_id, pay_period_start, pay_period_end, run_number,
                                ordinary_minutes, overtime_minutes, hourly_rate_cents,
                                ordinary_pay_cents, overtime_pay_cents, allowances_cents, deductions_cents,
                                gross_cents, taxable_gross_cents, super_cents, payg_cents, net_cents, created_at)
         VALUES (?, ?, ?, ?, ?, 480, 0, 3250, 26000, 0, 5000, 0, 31000, 31000, 3120, 620, 30380, ?)`,
      );
      const payslipId = Number(
        insertPayslip.run(run1, employeeId, "2029-01-08", "2029-01-14", 1, now).lastInsertRowid,
      );
      assert.throws(
        () => insertPayslip.run(run1, employeeId, "2029-01-08", "2029-01-14", 1, now),
        /constraint|unique/i,
        "payslip (pay_run_id, employee_id) must be unique",
      );

      const insertLine = db.prepare(
        `INSERT INTO payslip_lines (payslip_id, line_order, line_type, work_date, day_type,
                                     minutes, hourly_rate_cents, day_multiplier_bps,
                                     overtime_multiplier_bps, amount_cents, description)
         VALUES (?, ?, 'ordinary', '2029-01-08', 'weekday', 480, 3250, 10000, 15000, 26000, 'Ordinary — weekday')`,
      );
      insertLine.run(payslipId, 1);
      // ON DELETE CASCADE for payslip lines and pay-run adjustments.
      db.prepare("DELETE FROM payslips WHERE id = ?").run(payslipId);
      assert.equal(
        tableRows(db, "payslip_lines").filter((row) => Number(row.payslip_id) === payslipId).length,
        0,
        "deleting a payslip must cascade its payslip_lines",
      );
      db.prepare("DELETE FROM pay_runs WHERE id = ?").run(run1);
      assert.equal(
        tableRows(db, "pay_run_adjustments").filter((row) => Number(row.id) === adjustmentId).length,
        0,
        "deleting a pay run must cascade its adjustments",
      );
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});

test("AC-24..AC-28 schema: db:reset is additive/idempotent on fresh and existing databases and preserves Phase 1-3 baseline", () => {
  const dir = makeTempDir();
  const dbPath = `${dir}/phase4-reset.db`;
  try {
    for (let i = 0; i < 2; i += 1) {
      const result = runNpmScript("db:reset", { env: { DATABASE_PATH: dbPath } });
      assert.equal(result.status, 0, `db:reset #${i + 1} failed:\n${result.stdout}\n${result.stderr}`);
    }
    const db = openDb(dbPath);
    try {
      const migrations = tableRows(db, "migrations").map((row) => String(row.name));
      for (const name of [
        "001_phase1_foundation",
        "002_phase2_rostering",
        "003_phase3_timesheets",
        "004_phase4_payroll",
      ]) {
        assert.ok(migrations.includes(name), `db:reset must apply ${name}`);
      }
      assert.equal(tableRows(db, "business").length, 1);
      assert.equal(tableRows(db, "locations").length, 1);
      assert.equal(tableRows(db, "locations")[0].name, "Digipark Sydney");
      assert.equal(tableRows(db, "areas").length, 6);
      assert.equal(tableRows(db, "users").length, 9);
      assert.equal(tableRows(db, "employee_profiles").length, 9);
      assert.equal(tableRows(db, "payroll_settings").length, 1);
      assert.ok(tableRows(db, "public_holidays").length >= 11);
      assert.equal(tableRows(db, "tax_brackets").length, 5);

      const userCount = tableRows(db, "users").length;
      for (const table of [
        "pay_runs",
        "pay_run_adjustments",
        "payslips",
        "payslip_lines",
      ]) {
        assert.equal(tableRows(db, table).length, 0, `${table} must start empty after seed`);
      }
      assert.equal(tableRows(db, "users").length, userCount);
    } finally {
      db.close();
    }
  } finally {
    cleanupDir(dir);
  }
});
