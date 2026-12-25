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
