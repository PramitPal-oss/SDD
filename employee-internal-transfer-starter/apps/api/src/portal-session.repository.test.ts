import { jest } from '@jest/globals';
import type { Pool } from 'pg';
import { PostgresPortalSessionRepository } from './features/portal-session/portal-session.repository.js';

type QueryResult = { rows: unknown[] };

function createPool(rows: unknown[] = []) {
  const query = jest.fn<(sql: string, params?: unknown[]) => Promise<QueryResult>>()
    .mockResolvedValue({ rows });
  return { pool: { query } as unknown as Pool, query };
}

describe('portal-authentication.T05 portal session repository', () => {
  // portal-authentication.UT01 / UT02 / TC-API01-04 — data minimisation.
  it('projects only the fields the sign-in screen needs', async () => {
    const { pool, query } = createPool([
      { portal_user_id: 'local-employee', first_name: 'Asha', last_name: 'Rao', roles: ['EMPLOYEE'] }
    ]);

    const accounts = await new PostgresPortalSessionRepository(pool).listAccounts({ search: '', limit: 20 });

    expect(accounts).toEqual([
      {
        portalUserId: 'local-employee',
        displayName: 'Asha Rao',
        roles: ['EMPLOYEE'],
        primaryRoleLabel: 'Employee'
      }
    ]);

    const sql = query.mock.calls[0][0];
    for (const column of ['email', 'employee_code', 'manager_employee_id', 'employment_status']) {
      expect(sql).not.toContain(column);
    }
  });

  // portal-authentication.TC-API01-02 / TC-API01-03
  it('only offers employees that have a portal user identifier and a role', async () => {
    const { pool, query } = createPool();

    await new PostgresPortalSessionRepository(pool).listAccounts({ search: '', limit: 20 });
    const sql = query.mock.calls[0][0];

    expect(sql).toContain('portal_user_id IS NOT NULL');
    expect(sql).toContain('JOIN employee_roles');
  });

  it('resolves a sign-in subject with its role-derived permissions', async () => {
    const { pool, query } = createPool([
      {
        employee_id: 'emp-1',
        portal_user_id: 'local-employee',
        first_name: 'Asha',
        last_name: 'Rao',
        roles: ['EMPLOYEE'],
        permissions: ['transfer.request']
      }
    ]);

    const subject = await new PostgresPortalSessionRepository(pool)
      .findSignInSubject('local-employee');

    expect(subject).toEqual({
      employeeId: 'emp-1',
      portalUserId: 'local-employee',
      displayName: 'Asha Rao',
      roles: ['EMPLOYEE'],
      permissions: ['transfer.request']
    });
    expect(query.mock.calls[0][1]).toEqual(['local-employee']);
  });

  it('returns no subject for an unknown or role-less portal user', async () => {
    const { pool } = createPool([]);

    await expect(
      new PostgresPortalSessionRepository(pool).findSignInSubject('nobody')
    ).resolves.toBeNull();
  });

  it('creates a session from the token hash, employee and expiry', async () => {
    const { pool, query } = createPool();
    const expiresAt = new Date('2026-09-17T18:00:00.000Z');

    await new PostgresPortalSessionRepository(pool).createSession({
      tokenHash: 'a'.repeat(64),
      employeeId: 'emp-1',
      portalUserId: 'local-employee',
      expiresAt
    });

    expect(query.mock.calls[0][0]).toContain('INSERT INTO portal_sessions');
    expect(query.mock.calls[0][1]).toEqual(['a'.repeat(64), 'emp-1', 'local-employee', expiresAt]);
  });

  // portal-authentication.UT13, UT15, TC-SESSION-02, TC-SESSION-03 — the filter lives in SQL, so a
  // revoked or expired session can never be resolved by any caller.
  it('excludes revoked and expired sessions in the query itself', async () => {
    const { pool, query } = createPool([]);

    const resolved = await new PostgresPortalSessionRepository(pool)
      .findActiveSession('b'.repeat(64));
    const sql = query.mock.calls[0][0];

    expect(resolved).toBeNull();
    expect(sql).toContain('revoked_at IS NULL');
    expect(sql).toContain('expires_at > now()');
    expect(query.mock.calls[0][1]).toEqual(['b'.repeat(64)]);
  });

  it('resolves an active session to the authenticated identity', async () => {
    const { pool } = createPool([
      {
        employee_id: 'emp-1',
        portal_user_id: 'local-employee',
        first_name: 'Asha',
        last_name: 'Rao',
        roles: ['EMPLOYEE'],
        permissions: ['transfer.request']
      }
    ]);

    await expect(
      new PostgresPortalSessionRepository(pool).findActiveSession('b'.repeat(64))
    ).resolves.toEqual({
      employeeId: 'emp-1',
      portalUserId: 'local-employee',
      displayName: 'Asha Rao',
      roles: ['EMPLOYEE'],
      permissions: ['transfer.request']
    });
  });

  it('revokes a session by token hash', async () => {
    const { pool, query } = createPool();

    await new PostgresPortalSessionRepository(pool).revokeSession('c'.repeat(64));

    expect(query.mock.calls[0][0]).toContain('UPDATE portal_sessions');
    expect(query.mock.calls[0][0]).toContain('revoked_at');
    expect(query.mock.calls[0][1]).toEqual(['c'.repeat(64)]);
  });

  it('uses parameterised SQL for every statement', async () => {
    const { pool, query } = createPool();
    const repository = new PostgresPortalSessionRepository(pool);

    await repository.findSignInSubject("'; DROP TABLE employees; --");
    await repository.findActiveSession("'; DROP TABLE employees; --");
    await repository.revokeSession("'; DROP TABLE employees; --");

    for (const [sql] of query.mock.calls) {
      expect(sql).not.toContain('DROP TABLE');
      expect(sql).toContain('$1');
    }
  });
});
