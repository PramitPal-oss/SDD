-- Local demo fixtures only.
--
-- Extends migrations 007 and 009 with the organisational mapping the revised journey needs: an
-- organisation-level authority (CRO), an HR Vice President, department/location HR assignments, a
-- manager and an employee. They exist so every approval route — regular employee, manager and HR —
-- can be walked on one machine. They are NOT part of the product. Do not apply this migration to a
-- shared or production database.
--
-- The whole file is one transaction because migration 010 installs DEFERRABLE constraint triggers:
-- the "an HR user has a reporting manager" rule is evaluated once at COMMIT, so employees, manager
-- links and role grants may be written in any order within the transaction.

BEGIN;

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

INSERT INTO employees (employee_code, first_name, last_name, email,
                       department_id, location_id, job_position_id, employment_status, portal_user_id)
SELECT v.code, v.first_name, v.last_name, v.email, d.id, l.id, j.id, 'ACTIVE', v.portal_user_id
  FROM (VALUES
    ('E001', 'Rohan',   'Bhattacharya', 'rohan.bhattacharya@example.com', 'OPS', 'DEL', 'CHIEF_RESOURCING_OFFICER', 'local-cro'),
    ('E002', 'Sanjana', 'Ghosh',        'sanjana.ghosh@example.com',      'HR',  'BLR', 'HR_VICE_PRESIDENT',        'local-hrvp'),
    ('E003', 'Aditya',  'Saha',         'aditya.saha@example.com',        'RND', 'KOL', 'MANAGER',                  'local-rnd-manager'),
    ('E004', 'Ankita',  'Dutta',        'ankita.dutta@example.com',       'RND', 'KOL', 'HR_BUSINESS_PARTNER',      'local-rnd-hr'),
    ('E005', 'Pramit',  'Pal',          'pramit.pal@example.com',         'RND', 'KOL', 'SOFTWARE_ENGINEER',        'local-rnd-employee'),
    ('E006', 'Nikhil',  'Rao',          'nikhil.rao@example.com',         'RND', 'BLR', 'HR_BUSINESS_PARTNER',      'local-rnd-hr-blr')
  ) AS v(code, first_name, last_name, email, dept, loc, pos, portal_user_id)
  JOIN departments d   ON d.code = v.dept
  JOIN locations l     ON l.code = v.loc
  JOIN job_positions j ON j.code = v.pos
ON CONFLICT (employee_code) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Reporting lines
-- ---------------------------------------------------------------------------
--
--                         Rohan Bhattacharya (CRO)
--                          /                    \
--             Sanjana Ghosh (HRVP)        Aditya Saha (Manager, R&D Kolkata)
--              /            \                      |
--   Ankita Dutta (HR)   Nikhil Rao (HR)     Pramit Pal (Software Engineer)
--   R&D / Kolkata       R&D / Bengaluru
--
-- Ankita is Pramit's assigned HR through the R&D/Kolkata mapping, not through a column on Pramit's
-- row. She does not report to Aditya, so she can approve a transfer raised by his team without a
-- circular approval relationship.

UPDATE employees e SET manager_employee_id = m.id, updated_at = now()
  FROM (VALUES
    ('E002', 'E001'),
    ('E003', 'E001'),
    ('E004', 'E002'),
    ('E005', 'E003'),
    ('E006', 'E002'),
    -- Migrations 007/009 seeded these before HR users were required to have a reporting line.
    ('E300', 'E002'),
    ('E200', 'E001'),
    ('E900', 'E001')
  ) AS v(employee_code, manager_code)
  JOIN employees m ON m.employee_code = v.manager_code
 WHERE e.employee_code = v.employee_code
   AND e.manager_employee_id IS DISTINCT FROM m.id;

-- ---------------------------------------------------------------------------
-- Portal roles
-- ---------------------------------------------------------------------------
--
-- The CRO holds CRO only. Organisation-wide visibility exists so the CRO can act on escalated
-- approvals; it is not a general portal account and the CRO raises no transfer request of their own.

INSERT INTO employee_roles (employee_id, role_id)
SELECT e.id, r.id FROM employees e, roles r
 WHERE (e.employee_code, r.code) IN (
   ('E001', 'CRO'),
   ('E002', 'EMPLOYEE'), ('E002', 'HRVP'),
   ('E003', 'EMPLOYEE'), ('E003', 'MANAGER'),
   ('E004', 'EMPLOYEE'), ('E004', 'HR'),
   ('E005', 'EMPLOYEE'),
   ('E006', 'EMPLOYEE'), ('E006', 'HR')
 )
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- Department -> HR / HRVP mapping
-- ---------------------------------------------------------------------------
--
-- Scoped to the departments and locations the demo employees actually occupy, and nothing more.
--
-- An earlier revision of this fixture claimed a department-wide HR and HRVP for all twelve
-- departments, including departments holding no demo employee. That made the 500-record sample
-- workbook unimportable into a demo database: every row naming its own HRVP for, say, Finance was
-- correctly refused with HRVP_ASSIGNMENT_CONFLICT, because the fixture had already claimed Finance
-- for somebody else. A fixture must not assert authority over a department it has no employee in.
--
-- HR is mapped per location, which is also what exercises the location-aware resolution: R&D
-- Kolkata and R&D Bengaluru have different HR business partners. HRVP is mapped per department,
-- because that is the scope the HR escalation works at.

INSERT INTO department_hr_assignments (department_id, location_id, assignment_type, hr_employee_id)
SELECT d.id, l.id, 'HR', hr.id
  FROM (VALUES
    ('RND', 'KOL', 'E004'),   -- Pramit, Aditya, Ankita
    ('RND', 'BLR', 'E006'),   -- Nikhil
    ('ENG', 'KOL', 'E300'),   -- Asha, Vikram
    ('HR',  'BLR', 'E300'),   -- Meera, Sanjana
    ('IT',  'BLR', 'E300'),   -- Priya
    ('OPS', 'DEL', 'E300')    -- Rohan
  ) AS v(dept, loc, hr_code)
  JOIN departments d ON d.code = v.dept
  JOIN locations l   ON l.code = v.loc
  JOIN employees hr  ON hr.employee_code = v.hr_code
ON CONFLICT DO NOTHING;

INSERT INTO department_hr_assignments (department_id, location_id, assignment_type, hr_employee_id)
SELECT d.id, NULL, 'HRVP', hr.id
  FROM (VALUES
    ('RND', 'E002'),
    ('ENG', 'E002'),
    ('HR',  'E002'),
    ('IT',  'E002'),
    ('OPS', 'E002')
  ) AS v(dept, hr_code)
  JOIN departments d ON d.code = v.dept
  JOIN employees hr  ON hr.employee_code = v.hr_code
ON CONFLICT DO NOTHING;

COMMIT;
