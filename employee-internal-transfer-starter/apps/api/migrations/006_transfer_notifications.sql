-- Completion confirmation record. A notification is evidence of completion, never the source of it.

CREATE TABLE IF NOT EXISTS transfer_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_request_id uuid NOT NULL REFERENCES employee_transfer_requests(id) ON DELETE CASCADE,
  event_type varchar(40) NOT NULL CHECK (event_type IN ('TRANSFER_COMPLETED')),
  recipient_employee_id uuid NOT NULL REFERENCES employees(id),
  channel varchar(20) NOT NULL CHECK (channel IN ('PORTAL')),
  status varchar(20) NOT NULL CHECK (status IN ('PENDING','SENT','FAILED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  -- One completion event per transfer keeps duplicate processing idempotent (AC10).
  CONSTRAINT transfer_notification_unique UNIQUE (transfer_request_id, event_type)
);

CREATE INDEX IF NOT EXISTS transfer_notifications_request_idx ON transfer_notifications(transfer_request_id);
CREATE INDEX IF NOT EXISTS transfer_notifications_recipient_idx ON transfer_notifications(recipient_employee_id);
