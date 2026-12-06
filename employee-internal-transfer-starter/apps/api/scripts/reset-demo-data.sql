-- Resets the local demo database to an empty organisation, ready for a live employee import.
--
--   npm run demo:reset -w apps/api          (preferred: adds safety checks and row counts)
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/reset-demo-data.sql
--
-- LOCAL DEMO ONLY. This deletes every employee and everything derived from them.
--
-- Removed: employees, their skills, portal roles and HR mapping; job postings and their skills; applications,
--          interview rounds and reminders; notifications; the audit trail; sessions (everyone is signed out).
-- Kept:    departments, locations, job roles and the skills master list.
-- Re-created: the Super Administrator (E900 / local-super-admin), so the import can be performed.
-- Numbering restarts: the next posting is JOB-000001 and the next application APP-000001.

BEGIN;

-- One statement, naming every table. There is no CASCADE: if a table is added and not named here,
-- this fails loudly instead of quietly emptying something nobody meant to clear.
TRUNCATE TABLE
  audit_events, notifications, application_reminders, interview_rounds, applications,
  job_posting_skills, job_postings, sessions, employee_skills, hr_assignments, department_hrvp,
  portal_roles, employees
  RESTART IDENTITY;

ALTER SEQUENCE job_posting_number_seq RESTART WITH 1;
ALTER SEQUENCE application_number_seq RESTART WITH 1;

INSERT INTO employees (employee_code, first_name, last_name, email, department_id, location_id, job_role_id,
                       employment_status, portal_user_id)
SELECT 'E900', 'Priya', 'Nair', 'priya.nair@example.com', d.id, l.id, r.id, 'ACTIVE', 'local-super-admin'
  FROM departments d, locations l, job_roles r
 WHERE d.code = 'IT' AND l.code = 'BENGALURU' AND r.code = 'OPERATIONS_EXECUTIVE'
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO portal_roles (employee_id, role)
SELECT id, 'SUPER_ADMIN' FROM employees WHERE employee_code = 'E900'
ON CONFLICT DO NOTHING;

COMMIT;
