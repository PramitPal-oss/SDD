-- Internal Job Mobility: schema (see .ai-context/data-model.md).
-- Idempotent: safe to run again on an existing database.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- The earlier transfer-request design (ADR-0004) is retired. If a database still holds it, drop it once.
DO $$
BEGIN
  IF to_regclass('public.employee_transfer_requests') IS NOT NULL THEN
    DROP VIEW IF EXISTS employee_org_assignments;
    DROP TABLE IF EXISTS transfer_notifications, transfer_downstream_activities, transfer_approval_actions,
      employee_transfer_requests, department_hr_assignments, portal_sessions, role_permissions,
      employee_roles, employees, roles, job_positions, locations, departments CASCADE;
    DROP SEQUENCE IF EXISTS transfer_request_number_seq;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name varchar(150) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(50) NOT NULL UNIQUE,
  name varchar(150) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS job_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(80) NOT NULL UNIQUE,
  name varchar(150) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(60) NOT NULL,
  name_key varchar(60) NOT NULL UNIQUE,
  retired boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code varchar(50) NOT NULL UNIQUE,
  first_name varchar(100) NOT NULL,
  last_name varchar(100) NOT NULL,
  email varchar(254) NOT NULL UNIQUE,
  department_id uuid NOT NULL REFERENCES departments(id),
  location_id uuid NOT NULL REFERENCES locations(id),
  job_role_id uuid NOT NULL REFERENCES job_roles(id),
  manager_id uuid REFERENCES employees(id),          -- NULL means the employee is on the Bench
  hr_employee_id uuid REFERENCES employees(id),      -- Assigned HR
  total_experience_years numeric(4,1) NOT NULL DEFAULT 0 CHECK (total_experience_years >= 0),
  employment_status varchar(20) NOT NULL CHECK (employment_status IN ('ACTIVE','SERVING_NOTICE','INACTIVE')),
  portal_user_id varchar(150) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employee_not_own_manager CHECK (manager_id IS NULL OR manager_id <> id)
);
CREATE INDEX IF NOT EXISTS employees_manager_idx ON employees(manager_id);
CREATE INDEX IF NOT EXISTS employees_hr_idx ON employees(hr_employee_id);
CREATE INDEX IF NOT EXISTS employees_department_idx ON employees(department_id);

CREATE TABLE IF NOT EXISTS employee_skills (
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES skills(id),
  PRIMARY KEY (employee_id, skill_id)
);

-- Organisation-wide roles that are not derived from the reporting structure.
CREATE TABLE IF NOT EXISTS portal_roles (
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role varchar(20) NOT NULL CHECK (role IN ('CEO','CTO','HEAD_HR','HEAD_OPS','SUPER_ADMIN')),
  PRIMARY KEY (employee_id, role)
);

-- Which HR serves which department and location, and each department's HR Vice President.
CREATE TABLE IF NOT EXISTS hr_assignments (
  department_id uuid NOT NULL REFERENCES departments(id),
  location_id uuid NOT NULL REFERENCES locations(id),
  hr_employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  PRIMARY KEY (department_id, location_id)
);
CREATE TABLE IF NOT EXISTS department_hrvp (
  department_id uuid PRIMARY KEY REFERENCES departments(id),
  hrvp_employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash char(64) NOT NULL UNIQUE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE SEQUENCE IF NOT EXISTS job_posting_number_seq;
CREATE SEQUENCE IF NOT EXISTS application_number_seq;

CREATE TABLE IF NOT EXISTS job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id varchar(20) NOT NULL UNIQUE DEFAULT ('JOB-' || lpad(nextval('job_posting_number_seq')::text, 6, '0')),
  title varchar(150) NOT NULL,
  poster_id uuid NOT NULL REFERENCES employees(id),
  hiring_manager_id uuid NOT NULL REFERENCES employees(id),
  department_id uuid NOT NULL REFERENCES departments(id),
  location_id uuid NOT NULL REFERENCES locations(id),
  job_role_id uuid NOT NULL REFERENCES job_roles(id),
  openings integer NOT NULL CHECK (openings >= 1),
  min_experience_years numeric(4,1) NOT NULL DEFAULT 0,
  max_experience_years numeric(4,1),
  description text NOT NULL DEFAULT '',
  closing_date date NOT NULL,
  status varchar(12) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','OPEN','CLOSED','WITHDRAWN')),
  closed_reason varchar(20),
  needs_reassignment boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT experience_range CHECK (max_experience_years IS NULL OR min_experience_years <= max_experience_years)
);
CREATE INDEX IF NOT EXISTS job_postings_status_idx ON job_postings(status);
CREATE INDEX IF NOT EXISTS job_postings_department_idx ON job_postings(department_id);

CREATE TABLE IF NOT EXISTS job_posting_skills (
  posting_id uuid NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  skill_id uuid NOT NULL REFERENCES skills(id),
  kind varchar(4) NOT NULL CHECK (kind IN ('MUST','GOOD')),
  PRIMARY KEY (posting_id, skill_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id varchar(20) NOT NULL UNIQUE DEFAULT ('APP-' || lpad(nextval('application_number_seq')::text, 6, '0')),
  posting_id uuid NOT NULL REFERENCES job_postings(id),
  employee_id uuid NOT NULL REFERENCES employees(id),
  status varchar(24) NOT NULL CHECK (status IN (
    'APPLIED','MANAGER_APPROVED','IN_INTERVIEWS','SELECTED','TRANSFERRED',
    'MANAGER_REJECTED','INTERVIEW_REJECTED','WITHDRAWN','POSITION_FILLED','POSTING_CLOSED','POSTING_WITHDRAWN','EMPLOYEE_LEFT')),
  is_bench boolean NOT NULL DEFAULT false,
  match_percent integer NOT NULL,
  experience_met boolean NOT NULL,
  relocation boolean NOT NULL,
  matched_skills jsonb NOT NULL DEFAULT '[]',
  missing_skills jsonb NOT NULL DEFAULT '[]',
  manager_decision varchar(10) CHECK (manager_decision IN ('APPROVED','REJECTED','SKIPPED')),
  manager_comment text,
  decided_by uuid REFERENCES employees(id),
  decided_at timestamptz,
  release_date date,
  selected_at timestamptz,
  effective_date date,
  transferred_at timestamptz,
  previous_manager_id uuid REFERENCES employees(id),
  from_department_id uuid REFERENCES departments(id),
  blocked_reason varchar(40),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS applications_employee_idx ON applications(employee_id);
CREATE INDEX IF NOT EXISTS applications_posting_idx ON applications(posting_id);
-- An employee has one active application at a time (BUS-RULE-002).
CREATE UNIQUE INDEX IF NOT EXISTS applications_one_active_per_employee
  ON applications(employee_id) WHERE status IN ('APPLIED','MANAGER_APPROVED','IN_INTERVIEWS','SELECTED');

CREATE TABLE IF NOT EXISTS interview_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  seq integer NOT NULL,
  name varchar(100) NOT NULL,
  scheduled_at timestamptz NOT NULL,
  mode varchar(10) NOT NULL CHECK (mode IN ('IN_PERSON','ONLINE')),
  venue_or_link varchar(300),
  interviewers text NOT NULL DEFAULT '',
  notes text,
  result varchar(10) CHECK (result IN ('PASSED','FAILED','NO_SHOW')),
  feedback text,
  result_at timestamptz,
  cancelled boolean NOT NULL DEFAULT false,
  UNIQUE (application_id, seq)
);

CREATE TABLE IF NOT EXISTS application_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  sent_by uuid NOT NULL REFERENCES employees(id),
  sent_at timestamptz NOT NULL DEFAULT now()
);

-- Append-only audit trail of every decision (BRD-012.6).
CREATE TABLE IF NOT EXISTS audit_events (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES employees(id) ON DELETE SET NULL,
  action varchar(50) NOT NULL,
  posting_id uuid REFERENCES job_postings(id) ON DELETE SET NULL,
  application_id uuid REFERENCES applications(id) ON DELETE SET NULL,
  detail jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type varchar(50) NOT NULL,
  title varchar(200) NOT NULL,
  body text NOT NULL,
  link varchar(200),
  read_at timestamptz,
  email_status varchar(16) NOT NULL DEFAULT 'PENDING' CHECK (email_status IN ('PENDING','SENT','FAILED','NOT_APPLICABLE')),
  email_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_recipient_idx ON notifications(recipient_id, created_at DESC);

-- Who acts as an employee's HR. An HR user's own HR is the department's HR Vice President (BUS-RULE-015).
CREATE OR REPLACE VIEW employee_effective_hr AS
SELECT e.id AS employee_id,
       CASE WHEN e.hr_employee_id IS NULL
              OR e.hr_employee_id = e.id
              OR EXISTS (SELECT 1 FROM hr_assignments h WHERE h.hr_employee_id = e.id)
            THEN v.hrvp_employee_id
            ELSE e.hr_employee_id END AS hr_id
  FROM employees e
  LEFT JOIN department_hrvp v ON v.department_id = e.department_id;
