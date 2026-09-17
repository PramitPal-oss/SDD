-- Local demo fixture only.
--
-- BRD AS-015 assumes a Super Administrator exists before employee master data is imported, so
-- that the first import can be performed. This row represents that pre-existing administrator
-- for local execution. It is NOT part of the product: in an integrated environment the hosting
-- portal supplies the verified identity and employee master data arrives through
-- employee-data-import. Do not apply this migration to a shared or production database.

INSERT INTO employees (
  employee_code, first_name, last_name, email,
  department_id, location_id, job_position_id, employment_status, portal_user_id
)
SELECT 'E900', 'Priya', 'Nair', 'priya.nair@example.com',
       d.id, l.id, j.id, 'ACTIVE', 'local-super-admin'
  FROM departments d, locations l, job_positions j
 WHERE d.code = 'IT' AND l.code = 'BLR' AND j.code = 'OPERATIONS_EXECUTIVE'
ON CONFLICT (employee_code) DO NOTHING;

-- The administrator holds SUPER_ADMIN only: they administer employee master data and take no
-- part in the Internal Transfer approval journey (BRD 6.8).
INSERT INTO employee_roles (employee_id, role_id)
SELECT e.id, r.id FROM employees e, roles r
 WHERE e.employee_code = 'E900' AND r.code = 'SUPER_ADMIN'
ON CONFLICT DO NOTHING;
