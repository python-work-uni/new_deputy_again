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
