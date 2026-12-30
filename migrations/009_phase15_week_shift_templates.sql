-- Phase 15: Default Week Template slots.
-- Forward-only and D1-compatible (no transaction control, PRAGMA or VACUUM).
-- Defaults are inserted only for a baseline business row with matching
-- baseline area names; fresh empty schemas and custom areas receive no rows.
-- Each insert is duplicate-guarded by exact slot identity so re-applying is
-- safe and pre-existing rows are preserved.

CREATE TABLE IF NOT EXISTS week_template_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  area_id INTEGER NOT NULL REFERENCES areas(id),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes >= 0),
  active_days TEXT NOT NULL CHECK (
    length(active_days) = 7
    AND active_days NOT GLOB '*[^01]*'
    AND instr(active_days, '1') > 0
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_week_template_slots_area
  ON week_template_slots(area_id);

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '09:00', '17:00', 30, '1111100', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = 'Manager/Supervisor'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '09:00' AND w.end_time = '17:00'
        AND w.break_minutes = 30 AND w.active_days = '1111100'
   );

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '09:00', '17:00', 30, '1111111', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = 'Retail'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '09:00' AND w.end_time = '17:00'
        AND w.break_minutes = 30 AND w.active_days = '1111111'
   );

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '10:00', '16:00', 0, '0000111', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = 'Birthday Party'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '10:00' AND w.end_time = '16:00'
        AND w.break_minutes = 0 AND w.active_days = '0000111'
   );

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '09:00', '17:00', 30, '1111111', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = 'Reception and 7D Cinema'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '09:00' AND w.end_time = '17:00'
        AND w.break_minutes = 30 AND w.active_days = '1111111'
   );

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '09:00', '17:00', 30, '1111111', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = 'Guest Experience'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '09:00' AND w.end_time = '17:00'
        AND w.break_minutes = 30 AND w.active_days = '1111111'
   );

INSERT INTO week_template_slots (area_id, start_time, end_time, break_minutes, active_days, created_at, updated_at)
SELECT a.id, '09:00', '17:00', 30, '1111111', '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
  FROM areas a
 WHERE a.name = '7D'
   AND EXISTS (SELECT 1 FROM business)
   AND NOT EXISTS (
     SELECT 1 FROM week_template_slots w
      WHERE w.area_id = a.id AND w.start_time = '09:00' AND w.end_time = '17:00'
        AND w.break_minutes = 30 AND w.active_days = '1111111'
   );
