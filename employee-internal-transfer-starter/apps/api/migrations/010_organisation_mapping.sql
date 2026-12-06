-- Employee organisational mapping, location-aware HR/HRVP mapping, the organisation-level
-- authority (CRO), relationship-based access control and the escalated approval routes.
--
-- See .ai-context/data-model.md and
-- .ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md.
--
-- Design rule: an employee's Location, Department, Role and Reporting Manager are already columns
-- on `employees`. The Assigned HR / HRVP is NOT duplicated onto the employee row; it is resolved
-- relationally from `department_hr_assignments`, so one mapping change moves every affected
-- employee and no two rows can disagree about who an employee's HR is.

-- ---------------------------------------------------------------------------
-- 1. Roles and permissions
-- ---------------------------------------------------------------------------

INSERT INTO roles (code, name) VALUES
  ('HRVP', 'HR Vice President'),
  ('CRO', 'Chief Resourcing Officer')
ON CONFLICT (code) DO NOTHING;

-- CRO holds organisation-wide *read* and the escalated approval only. It deliberately receives no
-- write permission: organisation-wide visibility is not organisation-wide authority to change data.
-- HRVP is the departmental HR escalation and the fallback HR approver.
INSERT INTO role_permissions (role_id, permission)
SELECT r.id, p.permission
  FROM roles r
  JOIN (VALUES
    ('HR',        'employee.read.assigned'),
    ('MANAGER',   'employee.read.reports'),
    ('EMPLOYEE',  'employee.read.self'),
    ('HRVP',      'transfer.approve.hr'),
    ('HRVP',      'employee.read.department'),
    ('CRO',       'transfer.approve.cro'),
    ('CRO',       'employee.read.organisation')
  ) AS p(role_code, permission) ON p.role_code = r.code
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Department -> HR / HRVP mapping (location aware)
-- ---------------------------------------------------------------------------
--
-- location_id NULL means "every location of this department", so a department can be covered by a
-- single HR while a large department can name a different HR per location. Resolution prefers the
-- location-specific row and falls back to the department-wide row.

CREATE TABLE IF NOT EXISTS department_hr_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id),
  location_id uuid REFERENCES locations(id),
  assignment_type varchar(10) NOT NULL CHECK (assignment_type IN ('HR', 'HRVP')),
  hr_employee_id uuid NOT NULL REFERENCES employees(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- At most one HR and one HRVP per department/location scope, so "who is this employee's HR?" has
-- exactly one answer.
CREATE UNIQUE INDEX IF NOT EXISTS department_hr_scoped_unique
  ON department_hr_assignments(department_id, location_id, assignment_type)
  WHERE location_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS department_hr_default_unique
  ON department_hr_assignments(department_id, assignment_type)
  WHERE location_id IS NULL;

CREATE INDEX IF NOT EXISTS department_hr_employee_idx ON department_hr_assignments(hr_employee_id);
CREATE INDEX IF NOT EXISTS department_hr_department_idx ON department_hr_assignments(department_id);

-- ---------------------------------------------------------------------------
-- 3. Assigned HR / HRVP resolution
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION resolve_org_hr(
  p_department_id uuid,
  p_location_id uuid,
  p_assignment_type varchar
) RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT a.hr_employee_id
    FROM department_hr_assignments a
   WHERE a.department_id = p_department_id
     AND a.assignment_type = p_assignment_type
     AND (a.location_id = p_location_id OR a.location_id IS NULL)
   -- The location-specific mapping wins; the department-wide mapping is the fallback.
   ORDER BY (a.location_id IS NOT NULL) DESC
   LIMIT 1;
$$;

-- One place the whole application reads an employee's organisational mapping from.
CREATE OR REPLACE VIEW employee_org_assignments AS
SELECT
  e.id                        AS employee_id,
  e.employee_code,
  e.first_name,
  e.last_name,
  e.email,
  e.employment_status,
  e.portal_user_id,
  e.department_id,
  d.code                      AS department_code,
  d.name                      AS department_name,
  e.location_id,
  l.code                      AS location_code,
  l.name                      AS location_name,
  e.job_position_id,
  j.code                      AS job_position_code,
  j.name                      AS job_position_name,
  e.manager_employee_id,
  m.employee_code             AS manager_employee_code,
  m.first_name                AS manager_first_name,
  m.last_name                 AS manager_last_name,
  resolve_org_hr(e.department_id, e.location_id, 'HR')    AS hr_employee_id,
  resolve_org_hr(e.department_id, NULL, 'HRVP')           AS hrvp_employee_id
FROM employees e
JOIN departments d    ON d.id = e.department_id
JOIN locations l      ON l.id = e.location_id
JOIN job_positions j  ON j.id = e.job_position_id
LEFT JOIN employees m ON m.id = e.manager_employee_id;

-- ---------------------------------------------------------------------------
-- 4. HR users must themselves have a complete organisational mapping
-- ---------------------------------------------------------------------------
--
-- Department and Location are already NOT NULL on `employees`. The remaining rule — an HR/HRVP user
-- has a Reporting Manager — spans two tables, so it is a deferred constraint trigger: it is checked
-- once at COMMIT, which lets an import insert employees, link managers and grant roles in any order
-- inside one transaction while still refusing to commit an HR user with no reporting line.

-- Checks only the employee the triggering row touched, so the cost stays constant per row.
CREATE OR REPLACE FUNCTION assert_hr_user_has_manager(p_employee_id uuid) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  offending text;
BEGIN
  SELECT e.employee_code INTO offending
    FROM employees e
   WHERE e.id = p_employee_id
     AND e.manager_employee_id IS NULL
     AND EXISTS (
       SELECT 1 FROM employee_roles er
         JOIN roles r ON r.id = er.role_id
        WHERE er.employee_id = e.id AND r.code IN ('HR', 'HRVP')
     );

  IF offending IS NOT NULL THEN
    RAISE EXCEPTION 'HR user % must have a reporting manager', offending
      USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

-- One trigger function per table. A single function branching on TG_TABLE_NAME cannot work here:
-- PL/pgSQL resolves every field reference in an expression against NEW's actual row type, so
-- `NEW.employee_id` fails to compile when NEW is an `employees` row.
CREATE OR REPLACE FUNCTION enforce_hr_role_grant_has_manager() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM assert_hr_user_has_manager(NEW.employee_id);
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION enforce_hr_employee_has_manager() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM assert_hr_user_has_manager(NEW.id);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS employee_roles_hr_mapping_check ON employee_roles;
CREATE CONSTRAINT TRIGGER employee_roles_hr_mapping_check
  AFTER INSERT OR UPDATE ON employee_roles
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION enforce_hr_role_grant_has_manager();

DROP TRIGGER IF EXISTS employees_hr_mapping_check ON employees;
CREATE CONSTRAINT TRIGGER employees_hr_mapping_check
  AFTER INSERT OR UPDATE OF manager_employee_id ON employees
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION enforce_hr_employee_has_manager();

-- ---------------------------------------------------------------------------
-- 5. Transfer request: approval route and organisational snapshot
-- ---------------------------------------------------------------------------

ALTER TABLE employee_transfer_requests
  ADD COLUMN IF NOT EXISTS current_hr_employee_id uuid REFERENCES employees(id),
  ADD COLUMN IF NOT EXISTS current_hrvp_employee_id uuid REFERENCES employees(id),
  ADD COLUMN IF NOT EXISTS approval_route varchar(20) NOT NULL DEFAULT 'STANDARD';

ALTER TABLE employee_transfer_requests
  DROP CONSTRAINT IF EXISTS employee_transfer_requests_approval_route_check;
ALTER TABLE employee_transfer_requests
  ADD CONSTRAINT employee_transfer_requests_approval_route_check
  CHECK (approval_route IN ('STANDARD', 'MANAGER_TRANSFER', 'HR_TRANSFER'));

-- The escalated routes introduce one additional pending state.
ALTER TABLE employee_transfer_requests
  DROP CONSTRAINT IF EXISTS employee_transfer_requests_status_check;
ALTER TABLE employee_transfer_requests
  ADD CONSTRAINT employee_transfer_requests_status_check
  CHECK (status IN (
    'SUBMITTED',
    'PENDING_MANAGER_APPROVAL',
    'PENDING_HR_APPROVAL',
    'PENDING_CRO_APPROVAL',
    'APPROVED',
    'IN_PROGRESS',
    'COMPLETED',
    'REJECTED'
  ));

-- A transfer must change at least one of Location, Department or Role. NOT VALID so an existing
-- demo dataset is not rewritten; every new and updated row is checked.
ALTER TABLE employee_transfer_requests
  DROP CONSTRAINT IF EXISTS transfer_request_assignment_must_change;
ALTER TABLE employee_transfer_requests
  ADD CONSTRAINT transfer_request_assignment_must_change
  CHECK (
    proposed_department_id   IS DISTINCT FROM current_department_id
    OR proposed_location_id      IS DISTINCT FROM current_location_id
    OR proposed_job_position_id  IS DISTINCT FROM current_job_position_id
  ) NOT VALID;

CREATE INDEX IF NOT EXISTS transfer_requests_hr_idx ON employee_transfer_requests(current_hr_employee_id);
CREATE INDEX IF NOT EXISTS transfer_requests_route_status_idx ON employee_transfer_requests(approval_route, status);

-- ---------------------------------------------------------------------------
-- 6. Approval history: CRO stage and actor
-- ---------------------------------------------------------------------------

ALTER TABLE transfer_approval_actions
  DROP CONSTRAINT IF EXISTS transfer_approval_actions_stage_check;
ALTER TABLE transfer_approval_actions
  ADD CONSTRAINT transfer_approval_actions_stage_check
  CHECK (stage IN ('SUBMISSION', 'MANAGER_APPROVAL', 'HR_APPROVAL', 'CRO_APPROVAL'));

ALTER TABLE transfer_approval_actions
  DROP CONSTRAINT IF EXISTS transfer_approval_actions_actor_role_check;
ALTER TABLE transfer_approval_actions
  ADD CONSTRAINT transfer_approval_actions_actor_role_check
  CHECK (actor_role IN ('SYSTEM', 'MANAGER', 'HR', 'HRVP', 'CRO'));
