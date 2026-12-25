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
