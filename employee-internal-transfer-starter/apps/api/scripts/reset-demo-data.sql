-- Resets the local demo database to an empty organisation, ready for a live employee import.
--
--   npm run demo:reset -w apps/api          (preferred: adds safety checks and row counts)
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/reset-demo-data.sql
--
-- LOCAL DEMO ONLY. This deletes every employee and every transfer journey. It is the counterpart
-- to the local demo fixtures (migrations 007, 009 and 012) and must never be run against a shared
-- or production database.
--
-- What it removes:
--   every employee, their roles and the department -> HR mapping derived from them;
--   every transfer request with its approvals, downstream activities and notifications;
--   every portal session, so anyone signed in is signed out.
--
-- What it keeps:
--   organisational reference data - departments, locations, job positions (migrations 002, 011);
--   roles and role permissions;
--   the Super Administrator (E900 / local-super-admin), re-seeded below.
--
-- The administrator is kept because BRD AS-015 assumes one exists before employee master data is
-- imported. Without it nobody could perform the import this script exists to set up.
--
-- The demo organisation from migrations 007 and 012 is deliberately NOT restored. It and the
-- 500-record sample workbook describe two different organisations, and both claim an HR and HRVP
-- for the departments they occupy; loading both makes the import fail with HR_ASSIGNMENT_CONFLICT.
-- Leaving the organisation empty is what makes the sample workbook importable.

BEGIN;

-- One statement, because each of these tables carries a foreign key into another. Listed
-- explicitly rather than with CASCADE: if a future table references one of them and is not named
-- here, this fails loudly instead of quietly emptying a table nobody intended to clear.
TRUNCATE TABLE
  transfer_notifications,
  transfer_downstream_activities,
  transfer_approval_actions,
  employee_transfer_requests,
  department_hr_assignments,
  portal_sessions,
  employee_roles,
  employees;

-- A standalone sequence, so TRUNCATE does not reset it. Without this the first request of the
-- demo carries on from the last one before it, rather than reading TRF-000001.
ALTER SEQUENCE transfer_request_number_seq RESTART WITH 1;

-- Re-seed the Super Administrator, exactly as migration 009 does.
INSERT INTO employees (
  employee_code, first_name, last_name, email,
  department_id, location_id, job_position_id, employment_status, portal_user_id
)
SELECT 'E900', 'Priya', 'Nair', 'priya.nair@example.com',
       d.id, l.id, j.id, 'ACTIVE', 'local-super-admin'
  FROM departments d, locations l, job_positions j
 WHERE d.code = 'IT' AND l.code = 'BLR' AND j.code = 'OPERATIONS_EXECUTIVE'
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO employee_roles (employee_id, role_id)
SELECT e.id, r.id FROM employees e, roles r
 WHERE e.employee_code = 'E900' AND r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;

COMMIT;
