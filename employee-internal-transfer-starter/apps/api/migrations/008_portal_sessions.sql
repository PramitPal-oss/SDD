-- Portal authentication: roles, role-derived permissions, and server-side sessions.
-- See .ai-context/decisions/ADR-0001-portal-session-authentication.md.

INSERT INTO roles (code, name) VALUES ('SUPER_ADMIN', 'Super Administrator')
ON CONFLICT (code) DO NOTHING;

-- Permissions are derived from persisted role assignments rather than from environment
-- configuration, so a permission can never be granted to every actor at once.
CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission varchar(100) NOT NULL,
  PRIMARY KEY (role_id, permission)
);

INSERT INTO role_permissions (role_id, permission)
SELECT r.id, p.permission
  FROM roles r
  JOIN (VALUES
    ('EMPLOYEE', 'transfer.request'),
    ('MANAGER', 'transfer.approve.manager'),
    ('HR', 'transfer.approve.hr'),
    ('SUPER_ADMIN', 'employee.import'),
    ('SUPER_ADMIN', 'transfer.orchestrate')
  ) AS p(role_code, permission) ON p.role_code = r.code
ON CONFLICT DO NOTHING;

-- Only the SHA-256 hash of a session token is stored: a read-only disclosure of this table
-- must not yield usable sessions. The plaintext token exists only in the HttpOnly cookie.
CREATE TABLE IF NOT EXISTS portal_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash char(64) NOT NULL UNIQUE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  portal_user_id varchar(150) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS portal_sessions_employee_idx ON portal_sessions(employee_id);
CREATE INDEX IF NOT EXISTS portal_sessions_expires_idx ON portal_sessions(expires_at);
