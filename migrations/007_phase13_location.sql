-- Phase 13: consolidate the legacy two-location baseline
-- (Kestrel Pavilion id 1 + North Quay id 2) to the single Digipark Sydney
-- baseline location. Forward-only and D1-compatible: no transaction control,
-- PRAGMA or inserts, so fresh empty databases stay empty and already
-- consolidated databases are a safe no-op.

-- Rename the legacy primary baseline in place, preserving id/address/state.
UPDATE locations
   SET name = 'Digipark Sydney'
 WHERE name = 'Kestrel Pavilion'
   AND NOT EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

-- Move all references from legacy North Quay to the Digipark Sydney baseline.
UPDATE employee_profiles
   SET primary_location_id = (SELECT id FROM locations WHERE name = 'Digipark Sydney' ORDER BY id LIMIT 1)
 WHERE primary_location_id IN (SELECT id FROM locations WHERE name = 'North Quay')
   AND EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

UPDATE shifts
   SET location_id = (SELECT id FROM locations WHERE name = 'Digipark Sydney' ORDER BY id LIMIT 1)
 WHERE location_id IN (SELECT id FROM locations WHERE name = 'North Quay')
   AND EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

UPDATE clock_sessions
   SET location_id = (SELECT id FROM locations WHERE name = 'Digipark Sydney' ORDER BY id LIMIT 1)
 WHERE location_id IN (SELECT id FROM locations WHERE name = 'North Quay')
   AND EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

UPDATE timesheet_entries
   SET location_id = (SELECT id FROM locations WHERE name = 'Digipark Sydney' ORDER BY id LIMIT 1)
 WHERE location_id IN (SELECT id FROM locations WHERE name = 'North Quay')
   AND EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

UPDATE shift_offers
   SET target_location_id = (SELECT id FROM locations WHERE name = 'Digipark Sydney' ORDER BY id LIMIT 1)
 WHERE target_location_id IN (SELECT id FROM locations WHERE name = 'North Quay')
   AND EXISTS (SELECT 1 FROM locations WHERE name = 'Digipark Sydney');

-- Delete legacy North Quay only after every reference has moved.
DELETE FROM locations WHERE name = 'North Quay';
