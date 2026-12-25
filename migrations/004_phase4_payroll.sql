CREATE TABLE IF NOT EXISTS payroll_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        super_rate_bps INTEGER NOT NULL DEFAULT 1200,
        overtime_threshold_minutes INTEGER NOT NULL DEFAULT 480,
        overtime_multiplier_bps INTEGER NOT NULL DEFAULT 15000,
        weekday_multiplier_bps INTEGER NOT NULL DEFAULT 10000,
        saturday_multiplier_bps INTEGER NOT NULL DEFAULT 12500,
        sunday_multiplier_bps INTEGER NOT NULL DEFAULT 15000,
        public_holiday_multiplier_bps INTEGER NOT NULL DEFAULT 25000,
        medicare_levy_bps INTEGER NOT NULL DEFAULT 200,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS public_holidays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tax_brackets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tax_year TEXT NOT NULL,
        lower_bound_cents INTEGER NOT NULL,
        upper_bound_cents INTEGER,
        base_tax_cents INTEGER NOT NULL,
        rate_bps INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (tax_year, lower_bound_cents)
      );

      CREATE TABLE IF NOT EXISTS pay_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        period_start TEXT NOT NULL,
        period_end TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalised')),
        run_number INTEGER UNIQUE,
        period_days INTEGER NOT NULL CHECK (period_days > 0),
        created_by INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        finalised_by INTEGER REFERENCES users(id),
        finalised_at TEXT,
        settings_snapshot TEXT,
        totals_snapshot TEXT
      );

      CREATE TABLE IF NOT EXISTS pay_run_adjustments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pay_run_id INTEGER NOT NULL REFERENCES pay_runs(id) ON DELETE CASCADE,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        type TEXT NOT NULL CHECK (type IN ('allowance', 'deduction')),
        label TEXT NOT NULL,
        amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        created_by INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payslips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pay_run_id INTEGER NOT NULL REFERENCES pay_runs(id) ON DELETE CASCADE,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        pay_period_start TEXT NOT NULL,
        pay_period_end TEXT NOT NULL,
        run_number INTEGER NOT NULL,
        ordinary_minutes INTEGER NOT NULL,
        overtime_minutes INTEGER NOT NULL,
        hourly_rate_cents INTEGER NOT NULL,
        ordinary_pay_cents INTEGER NOT NULL,
        overtime_pay_cents INTEGER NOT NULL,
        allowances_cents INTEGER NOT NULL,
        deductions_cents INTEGER NOT NULL,
        gross_cents INTEGER NOT NULL,
        taxable_gross_cents INTEGER NOT NULL,
        super_cents INTEGER NOT NULL,
        payg_cents INTEGER NOT NULL,
        net_cents INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE (pay_run_id, employee_id)
      );

      CREATE TABLE IF NOT EXISTS payslip_lines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        payslip_id INTEGER NOT NULL REFERENCES payslips(id) ON DELETE CASCADE,
        line_order INTEGER NOT NULL,
        line_type TEXT NOT NULL CHECK (line_type IN ('ordinary', 'overtime', 'allowance', 'deduction', 'super', 'payg')),
        work_date TEXT,
        day_type TEXT,
        minutes INTEGER,
        hourly_rate_cents INTEGER,
        day_multiplier_bps INTEGER,
        overtime_multiplier_bps INTEGER,
        amount_cents INTEGER NOT NULL,
        description TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_payslip_lines_order
        ON payslip_lines(payslip_id, line_order);
      CREATE INDEX IF NOT EXISTS idx_pay_runs_period
        ON pay_runs(status, period_start, period_end);
      CREATE INDEX IF NOT EXISTS idx_pay_run_adjustments_run
        ON pay_run_adjustments(pay_run_id);
      CREATE INDEX IF NOT EXISTS idx_payslips_employee
        ON payslips(employee_id);
      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_pay_run
        ON timesheet_entries(pay_run_id);

      INSERT OR IGNORE INTO payroll_settings (
        id, super_rate_bps, overtime_threshold_minutes, overtime_multiplier_bps,
        weekday_multiplier_bps, saturday_multiplier_bps, sunday_multiplier_bps,
        public_holiday_multiplier_bps, medicare_levy_bps, updated_at
      ) VALUES (
        1, 1200, 480, 15000, 10000, 12500, 15000, 25000, 200, '2026-12-24T00:00:00.000Z'
      );

      INSERT OR IGNORE INTO public_holidays (id, date, name, created_at, updated_at) VALUES
        (1, '2026-01-01', 'New Year''s Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (2, '2026-01-26', 'Australia Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (3, '2026-04-03', 'Good Friday', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (4, '2026-04-04', 'Easter Saturday', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (5, '2026-04-05', 'Easter Sunday', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (6, '2026-04-06', 'Easter Monday', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (7, '2026-04-25', 'Anzac Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (8, '2026-06-08', 'King''s Birthday', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (9, '2026-10-05', 'Labour Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (10, '2026-12-25', 'Christmas Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (11, '2026-12-26', 'Boxing Day', '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z');

      INSERT OR IGNORE INTO tax_brackets (
        id, tax_year, lower_bound_cents, upper_bound_cents, base_tax_cents, rate_bps, created_at, updated_at
      ) VALUES
        (1, '2025-26', 0, 1820000, 0, 0, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (2, '2025-26', 1820000, 4500000, 0, 1600, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (3, '2025-26', 4500000, 13500000, 428800, 3000, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (4, '2025-26', 13500000, 19000000, 3128800, 3700, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'),
        (5, '2025-26', 19000000, NULL, 5163800, 4500, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z');
