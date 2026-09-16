-- Internal Transfer journey: portal identity link, workflow roles, and the transfer request record.

INSERT INTO roles (code, name) VALUES ('MANAGER', 'Manager'), ('HR', 'Human Resources')
ON CONFLICT (code) DO NOTHING;

-- The hosting portal owns authentication. This column maps a verified portal user to an employee record.
ALTER TABLE employees ADD COLUMN IF NOT EXISTS portal_user_id varchar(150);
CREATE UNIQUE INDEX IF NOT EXISTS employees_portal_user_idx ON employees(portal_user_id) WHERE portal_user_id IS NOT NULL;

CREATE SEQUENCE IF NOT EXISTS transfer_request_number_seq;

CREATE TABLE IF NOT EXISTS employee_transfer_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number varchar(20) NOT NULL UNIQUE,
  employee_id uuid NOT NULL REFERENCES employees(id),

  -- Snapshot of the employee's organisational state when the request was submitted.
  current_department_id uuid NOT NULL REFERENCES departments(id),
  current_location_id uuid NOT NULL REFERENCES locations(id),
  current_job_position_id uuid NOT NULL REFERENCES job_positions(id),
  current_manager_employee_id uuid REFERENCES employees(id),

  proposed_department_id uuid NOT NULL REFERENCES departments(id),
  proposed_location_id uuid NOT NULL REFERENCES locations(id),
  proposed_job_position_id uuid NOT NULL REFERENCES job_positions(id),

  effective_date date NOT NULL,
  reason varchar(1000),

  status varchar(30) NOT NULL CHECK (status IN (
    'SUBMITTED','PENDING_MANAGER_APPROVAL','PENDING_HR_APPROVAL','APPROVED','IN_PROGRESS','COMPLETED','REJECTED'
  )),

  submitted_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS transfer_requests_employee_idx ON employee_transfer_requests(employee_id);
CREATE INDEX IF NOT EXISTS transfer_requests_status_idx ON employee_transfer_requests(status);
CREATE INDEX IF NOT EXISTS transfer_requests_employee_created_idx ON employee_transfer_requests(employee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS transfer_requests_manager_idx ON employee_transfer_requests(current_manager_employee_id);

-- BUS-RULE-011: one active Internal Transfer Request per employee.
CREATE UNIQUE INDEX IF NOT EXISTS transfer_requests_one_active_per_employee
  ON employee_transfer_requests(employee_id)
  WHERE status NOT IN ('COMPLETED','REJECTED');
