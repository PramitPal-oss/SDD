-- Local demo fixtures only.
--
-- These rows exist so the journey can be walked end to end against DEV_AUTH_ENABLED in a local
-- environment. They are NOT part of the product: in an integrated environment the hosting portal
-- supplies the verified identity and employee master data arrives through employee-data-import.
-- Do not apply this migration to a shared or production database.

INSERT INTO employees (
  employee_code, first_name, last_name, email,
  department_id, location_id, job_position_id, employment_status, portal_user_id
)
SELECT 'E100', 'Asha', 'Rao', 'asha.rao@example.com',
       d.id, l.id, j.id, 'ACTIVE', 'local-employee'
  FROM departments d, locations l, job_positions j
 WHERE d.code = 'ENG' AND l.code = 'KOL' AND j.code = 'SOFTWARE_ENGINEER'
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO employees (
  employee_code, first_name, last_name, email,
  department_id, location_id, job_position_id, employment_status, portal_user_id
)
SELECT 'E200', 'Vikram', 'Sen', 'vikram.sen@example.com',
       d.id, l.id, j.id, 'ACTIVE', 'local-manager'
  FROM departments d, locations l, job_positions j
 WHERE d.code = 'ENG' AND l.code = 'KOL' AND j.code = 'MANAGER'
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO employees (
  employee_code, first_name, last_name, email,
  department_id, location_id, job_position_id, employment_status, portal_user_id
)
SELECT 'E300', 'Meera', 'Iyer', 'meera.iyer@example.com',
       d.id, l.id, j.id, 'ACTIVE', 'local-hr'
  FROM departments d, locations l, job_positions j
 WHERE d.code = 'HR' AND l.code = 'BLR' AND j.code = 'HR_EXECUTIVE'
ON CONFLICT (employee_code) DO NOTHING;

-- Asha reports to Vikram, so Vikram is the approving manager for her transfer request.
UPDATE employees SET manager_employee_id = (SELECT id FROM employees WHERE employee_code = 'E200')
 WHERE employee_code = 'E100';

INSERT INTO employee_roles (employee_id, role_id)
SELECT e.id, r.id FROM employees e, roles r
 WHERE (e.employee_code, r.code) IN (('E100','EMPLOYEE'), ('E200','EMPLOYEE'), ('E200','MANAGER'), ('E300','EMPLOYEE'), ('E300','HR'))
ON CONFLICT DO NOTHING;
