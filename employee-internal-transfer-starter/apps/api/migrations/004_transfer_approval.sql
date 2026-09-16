-- Approval workflow history. Append-only: a new decision never overwrites an earlier one.

CREATE TABLE IF NOT EXISTS transfer_approval_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_request_id uuid NOT NULL REFERENCES employee_transfer_requests(id) ON DELETE CASCADE,
  stage varchar(30) NOT NULL CHECK (stage IN ('SUBMISSION','MANAGER_APPROVAL','HR_APPROVAL')),
  action varchar(20) NOT NULL CHECK (action IN ('ROUTE','APPROVE','REJECT')),
  acted_by_employee_id uuid REFERENCES employees(id),
  acted_by_actor varchar(150) NOT NULL,
  actor_role varchar(20) NOT NULL CHECK (actor_role IN ('SYSTEM','MANAGER','HR')),
  comment varchar(1000),
  previous_status varchar(30) NOT NULL,
  new_status varchar(30) NOT NULL,
  acted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS approval_actions_request_idx ON transfer_approval_actions(transfer_request_id);
CREATE INDEX IF NOT EXISTS approval_actions_request_time_idx ON transfer_approval_actions(transfer_request_id, acted_at);
CREATE INDEX IF NOT EXISTS approval_actions_actor_idx ON transfer_approval_actions(acted_by_employee_id);

-- An approval stage may reach a final decision only once (AC9).
CREATE UNIQUE INDEX IF NOT EXISTS approval_actions_one_decision_per_stage
  ON transfer_approval_actions(transfer_request_id, stage)
  WHERE action IN ('APPROVE','REJECT');
