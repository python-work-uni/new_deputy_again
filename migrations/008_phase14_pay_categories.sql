-- Phase 14: pay categories with Normal/Sunday/Public-holiday hourly rates.
-- Forward-only and D1-compatible: no transaction control, PRAGMA or VACUUM.
-- Existing staff stay unassigned (pay_category_id NULL) with unchanged rates.
-- Defaults are inserted only when a baseline business row exists; fresh empty
-- schemas remain empty so seed/bootstrap own their deterministic defaults.

CREATE TABLE IF NOT EXISTS pay_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  normal_rate_cents INTEGER NOT NULL CHECK (normal_rate_cents >= 0),
  sunday_rate_cents INTEGER NOT NULL CHECK (sunday_rate_cents >= 0),
  public_holiday_rate_cents INTEGER NOT NULL CHECK (public_holiday_rate_cents >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

ALTER TABLE employee_profiles
  ADD COLUMN pay_category_id INTEGER REFERENCES pay_categories(id);

CREATE INDEX IF NOT EXISTS idx_profiles_pay_category
  ON employee_profiles(pay_category_id);

INSERT INTO pay_categories (
  name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at
)
SELECT 'Casual', 3305, 4600, 7200, '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
WHERE EXISTS (SELECT 1 FROM business)
  AND NOT EXISTS (SELECT 1 FROM pay_categories WHERE lower(name) = lower('Casual'));

INSERT INTO pay_categories (
  name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at
)
SELECT 'Part-time(Employees)', 0, 0, 0, '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
WHERE EXISTS (SELECT 1 FROM business)
  AND NOT EXISTS (SELECT 1 FROM pay_categories WHERE lower(name) = lower('Part-time(Employees)'));

INSERT INTO pay_categories (
  name, normal_rate_cents, sunday_rate_cents, public_holiday_rate_cents, created_at, updated_at
)
SELECT 'Part-time(Managers)', 0, 0, 0, '2026-12-30T00:00:00.000Z', '2026-12-30T00:00:00.000Z'
WHERE EXISTS (SELECT 1 FROM business)
  AND NOT EXISTS (SELECT 1 FROM pay_categories WHERE lower(name) = lower('Part-time(Managers)'));
