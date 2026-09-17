import type { Pool } from 'pg';
import { primaryRoleLabel } from './portal-session.roles.js';
import type {
  AuthenticatedPortalUser,
  NewSessionRecord,
  PortalAccount
} from './portal-session.types.js';

export interface PortalSessionRepository {
  listAccounts(): Promise<PortalAccount[]>;
  findSignInSubject(portalUserId: string): Promise<AuthenticatedPortalUser | null>;
  createSession(record: NewSessionRecord): Promise<void>;
  findActiveSession(tokenHash: string): Promise<AuthenticatedPortalUser | null>;
  revokeSession(tokenHash: string): Promise<void>;
}

interface AccountRow {
  portal_user_id: string;
  first_name: string;
  last_name: string;
  roles: string[];
}

interface IdentityRow extends AccountRow {
  employee_id: string;
  permissions: string[];
}

// Permissions are the union of the permissions of every role held. The aggregation happens in SQL
// so that authenticating a request costs one round trip.
const ROLE_AGGREGATION = `
       array_agg(DISTINCT r.code) AS roles,
       coalesce(
         array_agg(DISTINCT rp.permission) FILTER (WHERE rp.permission IS NOT NULL),
         ARRAY[]::varchar[]
       ) AS permissions`;

function toIdentity(row: IdentityRow): AuthenticatedPortalUser {
  return {
    employeeId: row.employee_id,
    portalUserId: row.portal_user_id,
    displayName: `${row.first_name} ${row.last_name}`,
    roles: row.roles,
    permissions: row.permissions
  };
}

export class PostgresPortalSessionRepository implements PortalSessionRepository {
  constructor(private readonly pool: Pool) {}

  /**
   * The sign-in screen needs a name, an identifier and a role. It must not become a directory of
   * employee master data, so nothing else is selected (portal-authentication.AC2).
   *
   * Only employees that can actually sign in are offered: the inner join on employee_roles drops
   * role-less employees, and the predicate drops employees with no portal user identifier.
   */
  async listAccounts(): Promise<PortalAccount[]> {
    const { rows } = await this.pool.query<AccountRow>(`
      SELECT e.portal_user_id, e.first_name, e.last_name, array_agg(DISTINCT r.code) AS roles
        FROM employees e
        JOIN employee_roles er ON er.employee_id = e.id
        JOIN roles r ON r.id = er.role_id
       WHERE e.portal_user_id IS NOT NULL
       GROUP BY e.id, e.portal_user_id, e.first_name, e.last_name
       ORDER BY e.first_name, e.last_name`);

    return rows.map((row) => ({
      portalUserId: row.portal_user_id,
      displayName: `${row.first_name} ${row.last_name}`,
      roles: row.roles,
      primaryRoleLabel: primaryRoleLabel(row.roles)
    }));
  }

  /**
   * Resolves the portal user a sign-in names. The inner join on employee_roles means an employee
   * holding no role produces no row, so an unknown user and a role-less user are already
   * indistinguishable here rather than being distinguished and then merged later.
   */
  async findSignInSubject(portalUserId: string): Promise<AuthenticatedPortalUser | null> {
    const { rows } = await this.pool.query<IdentityRow>(`
      SELECT e.id AS employee_id, e.portal_user_id, e.first_name, e.last_name,
      ${ROLE_AGGREGATION}
        FROM employees e
        JOIN employee_roles er ON er.employee_id = e.id
        JOIN roles r ON r.id = er.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
       WHERE e.portal_user_id = $1
       GROUP BY e.id, e.portal_user_id, e.first_name, e.last_name`, [portalUserId]);

    return rows[0] ? toIdentity(rows[0]) : null;
  }

  async createSession(record: NewSessionRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO portal_sessions (token_hash, employee_id, portal_user_id, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [record.tokenHash, record.employeeId, record.portalUserId, record.expiresAt]
    );
  }

  /**
   * Expiry and revocation are evaluated in SQL, so "is this session usable" is answered by the same
   * query that fetches it and no caller can forget to check (portal-authentication.AC8, AC9).
   */
  async findActiveSession(tokenHash: string): Promise<AuthenticatedPortalUser | null> {
    const { rows } = await this.pool.query<IdentityRow>(`
      SELECT s.employee_id, s.portal_user_id, e.first_name, e.last_name,
      ${ROLE_AGGREGATION}
        FROM portal_sessions s
        JOIN employees e ON e.id = s.employee_id
        JOIN employee_roles er ON er.employee_id = e.id
        JOIN roles r ON r.id = er.role_id
        LEFT JOIN role_permissions rp ON rp.role_id = r.id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > now()
       GROUP BY s.id, s.employee_id, s.portal_user_id, e.first_name, e.last_name`, [tokenHash]);

    return rows[0] ? toIdentity(rows[0]) : null;
  }

  async revokeSession(tokenHash: string): Promise<void> {
    await this.pool.query(
      `UPDATE portal_sessions SET revoked_at = now()
        WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash]
    );
  }
}
