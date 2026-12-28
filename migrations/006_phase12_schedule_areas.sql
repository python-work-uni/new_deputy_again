-- Phase 12: align default shift areas with the six fixed Kestrel Pavilion areas.
-- Legacy baseline rows are renamed in place so ids and all area_id references
-- (employee_profiles, shifts, clock_sessions, timesheet_entries) are preserved,
-- and custom areas are left untouched. Birthday Party and 7D are appended only
-- when the areas table is non-empty and the name is absent; a fresh empty
-- schema after migrations therefore keeps zero area rows until seed/bootstrap.

UPDATE areas
   SET name = 'Manager/Supervisor', colour = '#40406d'
 WHERE name = 'Floor Lead';

UPDATE areas
   SET name = 'Guest Experience', colour = '#1f77bc'
 WHERE name = 'Guest Desk';

UPDATE areas
   SET name = 'Reception and 7D Cinema', colour = '#108f6e'
 WHERE name = 'Reception';

UPDATE areas
   SET name = 'Retail', colour = '#ba4993'
 WHERE name = 'Kitchen';

INSERT INTO areas (name, colour)
SELECT 'Birthday Party', '#d97706'
 WHERE EXISTS (SELECT 1 FROM areas)
   AND NOT EXISTS (SELECT 1 FROM areas WHERE name = 'Birthday Party');

INSERT INTO areas (name, colour)
SELECT '7D', '#7c3aed'
 WHERE EXISTS (SELECT 1 FROM areas)
   AND NOT EXISTS (SELECT 1 FROM areas WHERE name = '7D');
