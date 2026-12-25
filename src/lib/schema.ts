import type { DatabaseSync } from "node:sqlite";

export interface Migration {
  name: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    name: "001_phase1_foundation",
    sql: `
      CREATE TABLE IF NOT EXISTS business (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL,
        timezone TEXT NOT NULL,
        currency TEXT NOT NULL,
        week_start TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS areas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        colour TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('manager', 'employee')),
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS employee_profiles (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        preferred_name TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        employment_type TEXT NOT NULL CHECK (employment_type IN ('full-time', 'part-time', 'casual')),
        start_date TEXT NOT NULL,
        primary_location_id INTEGER NOT NULL REFERENCES locations(id),
        area_id INTEGER NOT NULL REFERENCES areas(id),
        hourly_rate_cents INTEGER NOT NULL CHECK (hourly_rate_cents >= 0),
        annual_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (annual_leave_days >= 0),
        sick_leave_days INTEGER NOT NULL DEFAULT 0 CHECK (sick_leave_days >= 0)
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        token_hash TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_profiles_location ON employee_profiles(primary_location_id);
      CREATE INDEX IF NOT EXISTS idx_profiles_area ON employee_profiles(area_id);
    `,
  },
  {
    name: "002_phase2_rostering",
    sql: `
      CREATE TABLE IF NOT EXISTS shifts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER REFERENCES users(id),
        location_id INTEGER NOT NULL REFERENCES locations(id),
        area_id INTEGER NOT NULL REFERENCES areas(id),
        work_date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
        notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS open_shift_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'approved', 'not_selected', 'withdrawn')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS availability_weekly (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        weekday TEXT NOT NULL
          CHECK (weekday IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday')),
        available INTEGER NOT NULL DEFAULT 1 CHECK (available IN (0, 1)),
        start_time TEXT,
        end_time TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS availability_date_blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leave_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        type TEXT NOT NULL CHECK (type IN ('annual', 'sick', 'unpaid')),
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        reason TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
        manager_note TEXT,
        decided_by INTEGER REFERENCES users(id),
        decided_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS shift_offers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        original_employee_id INTEGER NOT NULL REFERENCES users(id),
        target_type TEXT NOT NULL CHECK (target_type IN ('location', 'employee')),
        target_employee_id INTEGER REFERENCES users(id),
        target_location_id INTEGER REFERENCES locations(id),
        note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'accepted', 'withdrawn', 'approved', 'declined')),
        accepted_by INTEGER REFERENCES users(id),
        accepted_at TEXT,
        manager_note TEXT,
        decided_by INTEGER REFERENCES users(id),
        decided_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS shift_swaps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        requester_shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        target_shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        requester_id INTEGER NOT NULL REFERENCES users(id),
        target_employee_id INTEGER NOT NULL REFERENCES users(id),
        note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'accepted', 'declined', 'withdrawn', 'approved')),
        accepted_at TEXT,
        manager_note TEXT,
        decided_by INTEGER REFERENCES users(id),
        decided_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        entity_type TEXT,
        entity_id INTEGER,
        read_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS timesheet_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        shift_id INTEGER REFERENCES shifts(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_shifts_work_date ON shifts(work_date);
      CREATE INDEX IF NOT EXISTS idx_shifts_employee ON shifts(employee_id, work_date);
      CREATE INDEX IF NOT EXISTS idx_shifts_location ON shifts(location_id, work_date);
      CREATE INDEX IF NOT EXISTS idx_shifts_area ON shifts(area_id);
      CREATE INDEX IF NOT EXISTS idx_open_shift_requests_shift ON open_shift_requests(shift_id);
      CREATE INDEX IF NOT EXISTS idx_open_shift_requests_employee ON open_shift_requests(employee_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_availability_weekly_unique ON availability_weekly(employee_id, weekday);
      CREATE INDEX IF NOT EXISTS idx_availability_date_blocks_employee ON availability_date_blocks(employee_id, date);
      CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests(employee_id, start_date, end_date);
      CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);
      CREATE INDEX IF NOT EXISTS idx_shift_offers_shift ON shift_offers(shift_id);
      CREATE INDEX IF NOT EXISTS idx_shift_offers_original ON shift_offers(original_employee_id);
      CREATE INDEX IF NOT EXISTS idx_shift_swaps_requester ON shift_swaps(requester_id);
      CREATE INDEX IF NOT EXISTS idx_shift_swaps_target ON shift_swaps(target_employee_id);
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_shift ON timesheet_entries(shift_id);
    `,
  },
  {
    name: "003_phase3_timesheets",
    sql: `
      CREATE TABLE IF NOT EXISTS clock_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_id INTEGER NOT NULL REFERENCES users(id),
        shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
        location_id INTEGER NOT NULL REFERENCES locations(id),
        area_id INTEGER NOT NULL REFERENCES areas(id),
        started_at TEXT NOT NULL,
        ended_at TEXT,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_clock_sessions_active_employee
        ON clock_sessions(employee_id) WHERE ended_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_clock_sessions_employee
        ON clock_sessions(employee_id, started_at);
      CREATE INDEX IF NOT EXISTS idx_clock_sessions_shift
        ON clock_sessions(shift_id);

      CREATE TABLE IF NOT EXISTS clock_breaks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        clock_session_id INTEGER NOT NULL REFERENCES clock_sessions(id) ON DELETE CASCADE,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_clock_breaks_active_session
        ON clock_breaks(clock_session_id) WHERE ended_at IS NULL;
      CREATE INDEX IF NOT EXISTS idx_clock_breaks_session
        ON clock_breaks(clock_session_id, started_at);

      ALTER TABLE timesheet_entries ADD COLUMN location_id INTEGER REFERENCES locations(id);
      ALTER TABLE timesheet_entries ADD COLUMN area_id INTEGER REFERENCES areas(id);
      ALTER TABLE timesheet_entries ADD COLUMN work_date TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN started_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN ended_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN break_minutes INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE timesheet_entries ADD COLUMN payable_minutes INTEGER;
      ALTER TABLE timesheet_entries ADD COLUMN scheduled_start_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN scheduled_end_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN scheduled_break_minutes INTEGER;
      ALTER TABLE timesheet_entries ADD COLUMN scheduled_payable_minutes INTEGER;
      ALTER TABLE timesheet_entries ADD COLUMN notes TEXT NOT NULL DEFAULT '';
      ALTER TABLE timesheet_entries ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected'));
      ALTER TABLE timesheet_entries ADD COLUMN rejection_reason TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN approved_by INTEGER REFERENCES users(id);
      ALTER TABLE timesheet_entries ADD COLUMN approved_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN rejected_by INTEGER REFERENCES users(id);
      ALTER TABLE timesheet_entries ADD COLUMN rejected_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN edited_by INTEGER REFERENCES users(id);
      ALTER TABLE timesheet_entries ADD COLUMN edited_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN resubmitted_at TEXT;
      ALTER TABLE timesheet_entries ADD COLUMN pay_run_id INTEGER;
      ALTER TABLE timesheet_entries ADD COLUMN source TEXT NOT NULL DEFAULT 'clock';
      ALTER TABLE timesheet_entries ADD COLUMN created_by INTEGER REFERENCES users(id);
      ALTER TABLE timesheet_entries ADD COLUMN updated_at TEXT;

      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_employee_date
        ON timesheet_entries(employee_id, work_date);
      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_status
        ON timesheet_entries(status);
      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_pay_run
        ON timesheet_entries(pay_run_id);
      CREATE INDEX IF NOT EXISTS idx_timesheet_entries_shift
        ON timesheet_entries(shift_id);
    `,
  },
  {
    name: "004_phase4_payroll",
    sql: `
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
    `,
  },
  {
    name: "005_phase5_team",
    sql: `
      CREATE TABLE IF NOT EXISTS news_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL CHECK (length(trim(title)) > 0),
        body TEXT NOT NULL CHECK (length(trim(body)) > 0),
        author_id INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_news_posts_created_at_id
        ON news_posts(created_at DESC, id DESC);

      CREATE TABLE IF NOT EXISTS channels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL COLLATE NOCASE CHECK (length(trim(name)) > 0),
        created_by INTEGER REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_channels_name_nocase
        ON channels(name COLLATE NOCASE);

      CREATE TABLE IF NOT EXISTS conversations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL DEFAULT 'direct' CHECK (type IN ('direct')),
        user_low_id INTEGER NOT NULL REFERENCES users(id),
        user_high_id INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (user_low_id < user_high_id)
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_conversations_canonical_pair
        ON conversations(user_low_id, user_high_id);

      CREATE TABLE IF NOT EXISTS conversation_participants (
        conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (conversation_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id INTEGER REFERENCES channels(id) ON DELETE CASCADE,
        conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
        author_id INTEGER NOT NULL REFERENCES users(id),
        body TEXT NOT NULL CHECK (length(trim(body)) > 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (
          (channel_id IS NOT NULL AND conversation_id IS NULL) OR
          (channel_id IS NULL AND conversation_id IS NOT NULL)
        )
      );

      CREATE INDEX IF NOT EXISTS idx_messages_channel_created_at
        ON messages(channel_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_messages_conversation_created_at
        ON messages(conversation_id, created_at);

      CREATE TABLE IF NOT EXISTS read_markers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        channel_id INTEGER REFERENCES channels(id) ON DELETE CASCADE,
        conversation_id INTEGER REFERENCES conversations(id) ON DELETE CASCADE,
        last_read_message_id INTEGER,
        last_read_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        CHECK (
          (channel_id IS NOT NULL AND conversation_id IS NULL) OR
          (channel_id IS NULL AND conversation_id IS NOT NULL)
        )
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_read_markers_user_channel
        ON read_markers(user_id, channel_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_read_markers_user_conversation
        ON read_markers(user_id, conversation_id);
    `,
  },
];

export function migrateDatabase(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL
    );
  `);
  const appliedRows = db.prepare("SELECT name FROM migrations").all() as Array<{ name: string }>;
  const applied = new Set(appliedRows.map((row) => String(row.name)));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(migration.sql);
      db.prepare("INSERT INTO migrations (name, applied_at) VALUES (?, ?)").run(
        migration.name,
        new Date().toISOString(),
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
