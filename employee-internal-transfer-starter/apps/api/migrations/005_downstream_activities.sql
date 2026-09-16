-- Downstream fulfilment activities. Each required activity is tracked independently of the others.

CREATE TABLE IF NOT EXISTS transfer_downstream_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_request_id uuid NOT NULL REFERENCES employee_transfer_requests(id) ON DELETE CASCADE,
  activity_type varchar(30) NOT NULL CHECK (activity_type IN (
    'ORGANISATIONAL_UPDATE','PAYROLL_UPDATE','IT_ACCESS_UPDATE','FACILITIES_UPDATE'
  )),
  status varchar(20) NOT NULL CHECK (status IN (
    'NOT_STARTED','PENDING','IN_PROGRESS','COMPLETED','FAILED','NOT_REQUIRED'
  )),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  reference_id varchar(150),
  last_error_code varchar(100),
  started_at timestamptz,
  completed_at timestamptz,
  last_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Prevents duplicate orchestration creating a second activity set (AC11).
  CONSTRAINT downstream_activity_unique UNIQUE (transfer_request_id, activity_type)
);

CREATE INDEX IF NOT EXISTS downstream_activities_request_idx ON transfer_downstream_activities(transfer_request_id);
CREATE INDEX IF NOT EXISTS downstream_activities_status_idx ON transfer_downstream_activities(status);
CREATE INDEX IF NOT EXISTS downstream_activities_type_status_idx ON transfer_downstream_activities(activity_type, status);
CREATE INDEX IF NOT EXISTS downstream_activities_last_attempt_idx ON transfer_downstream_activities(last_attempt_at);
