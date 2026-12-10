-- BRD v1.1 (BR-007.6 to BR-007.9): the hiring manager shortlists released applicants before HR interviews them.
-- Safe to run again.

ALTER TABLE applications ADD COLUMN IF NOT EXISTS shortlist_decision varchar(16)
  CHECK (shortlist_decision IN ('SHORTLISTED','NOT_SHORTLISTED'));
ALTER TABLE applications ADD COLUMN IF NOT EXISTS shortlist_reason text;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS shortlisted_by uuid REFERENCES employees(id);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS shortlist_decided_at timestamptz;

-- Two new statuses: SHORTLISTED (live) and NOT_SHORTLISTED (ended).
ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE applications ADD CONSTRAINT applications_status_check CHECK (status IN (
  'APPLIED','MANAGER_APPROVED','SHORTLISTED','IN_INTERVIEWS','SELECTED','TRANSFERRED',
  'MANAGER_REJECTED','NOT_SHORTLISTED','INTERVIEW_REJECTED','WITHDRAWN','POSITION_FILLED','POSTING_CLOSED','POSTING_WITHDRAWN','EMPLOYEE_LEFT'));

-- A shortlisted application is still the employee's one active application (BUS-RULE-002).
DROP INDEX IF EXISTS applications_one_active_per_employee;
CREATE UNIQUE INDEX applications_one_active_per_employee
  ON applications(employee_id) WHERE status IN ('APPLIED','MANAGER_APPROVED','SHORTLISTED','IN_INTERVIEWS','SELECTED');

-- Applications already in interviews before this change were, in effect, shortlisted.
UPDATE applications SET shortlist_decision = 'SHORTLISTED'
 WHERE shortlist_decision IS NULL AND status IN ('IN_INTERVIEWS','SELECTED','TRANSFERRED','INTERVIEW_REJECTED');
