import { jest } from '@jest/globals';
import {
  DEFAULT_ACCOUNT_RESULTS,
  MAX_ACCOUNT_RESULTS,
  PortalSessionService
} from './features/portal-session/portal-session.service.js';
import type { PortalSessionRepository } from './features/portal-session/portal-session.repository.js';
import { PostgresPortalSessionRepository } from './features/portal-session/portal-session.repository.js';
import type { Pool } from 'pg';

function buildRepository(overrides: Partial<PortalSessionRepository> = {}): PortalSessionRepository {
  return {
    listAccounts: jest.fn<PortalSessionRepository['listAccounts']>().mockResolvedValue([]),
    countAccounts: jest.fn<PortalSessionRepository['countAccounts']>().mockResolvedValue(0),
    findSignInSubject: jest.fn<PortalSessionRepository['findSignInSubject']>().mockResolvedValue(null),
    createSession: jest.fn<PortalSessionRepository['createSession']>().mockResolvedValue(undefined),
    findActiveSession: jest.fn<PortalSessionRepository['findActiveSession']>().mockResolvedValue(null),
    revokeSession: jest.fn<PortalSessionRepository['revokeSession']>().mockResolvedValue(undefined),
    ...overrides
  } as PortalSessionRepository;
}

const service = (repository: PortalSessionRepository) =>
  new PortalSessionService({ repository, sessionTtlHours: 8 });

/**
 * portal-authentication.T16 — the sign-in list is searched and bounded on the server.
 *
 * An imported organisation has hundreds of sign-in accounts, and this endpoint is reachable before
 * sign-in, so it must never hand out the whole directory in one response.
 */
describe('portal-authentication.T16 sign-in account search', () => {
  it('UT30 — trims the term and applies the default bound', async () => {
    const repository = buildRepository();
    await service(repository).searchAccounts('  ghosh  ', DEFAULT_ACCOUNT_RESULTS);
    expect(repository.listAccounts).toHaveBeenCalledWith({
      search: 'ghosh',
      limit: DEFAULT_ACCOUNT_RESULTS
    });
    expect(repository.countAccounts).toHaveBeenCalledWith('ghosh');
  });

  it('UT31 — caps the page size however large a limit is asked for', async () => {
    const repository = buildRepository();
    await service(repository).searchAccounts('', 10_000);
    expect(repository.listAccounts).toHaveBeenCalledWith(
      expect.objectContaining({ limit: MAX_ACCOUNT_RESULTS })
    );
  });

  it('UT31 — never asks for fewer than one row', async () => {
    const repository = buildRepository();
    await service(repository).searchAccounts('', 0);
    expect(repository.listAccounts).toHaveBeenCalledWith(expect.objectContaining({ limit: 1 }));
  });

  it('UT32 — reports the total so the screen can say the list is truncated', async () => {
    const repository = buildRepository({
      listAccounts: jest.fn<PortalSessionRepository['listAccounts']>().mockResolvedValue([
        { portalUserId: 'a.one', displayName: 'A One', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' }
      ]),
      countAccounts: jest.fn<PortalSessionRepository['countAccounts']>().mockResolvedValue(501)
    });
    const result = await service(repository).searchAccounts('', 20);
    expect(result).toMatchObject({ total: 501, truncated: true });
    expect(result.accounts).toHaveLength(1);
  });

  it('is not truncated when the page holds everything that matched', async () => {
    const repository = buildRepository({
      listAccounts: jest.fn<PortalSessionRepository['listAccounts']>().mockResolvedValue([
        { portalUserId: 'a.one', displayName: 'A One', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' }
      ]),
      countAccounts: jest.fn<PortalSessionRepository['countAccounts']>().mockResolvedValue(1)
    });
    expect(await service(repository).searchAccounts('', 20)).toMatchObject({ truncated: false });
  });
});

describe('portal-authentication.T16 search query construction', () => {
  function createPool() {
    const query = jest.fn<(sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>>()
      .mockResolvedValue({ rows: [] });
    return { pool: { query } as unknown as Pool, query };
  }

  it('UT33 — filters and bounds inside SQL, with the term as a parameter', async () => {
    const { pool, query } = createPool();
    await new PostgresPortalSessionRepository(pool).listAccounts({ search: 'ghosh', limit: 20 });

    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('ILIKE');
    expect(sql).toContain('LIMIT $2');
    expect(params).toEqual(['ghosh', 20]);
    // Never concatenated into the statement.
    expect(sql).not.toContain('ghosh');
  });

  /*
   * UT34 — the endpoint is reachable before sign-in, so it must not be searchable by a value it
   * never returns. Searching by employee code or email would let an unauthenticated caller confirm
   * that value exists without ever seeing it in a response.
   */
  it('UT34 — searches only the display name and the portal user identifier', async () => {
    const { pool, query } = createPool();
    await new PostgresPortalSessionRepository(pool).listAccounts({ search: '', limit: 20 });

    const sql = query.mock.calls[0][0];
    expect(sql).toContain('first_name');
    expect(sql).toContain('portal_user_id ILIKE');
    for (const disclosed of ['employee_code', 'email', 'employment_status']) {
      expect(sql).not.toContain(disclosed);
    }
  });

  it('UT33 — counts with the same predicate as the page it describes', async () => {
    const { pool, query } = createPool();
    const repository = new PostgresPortalSessionRepository(pool);
    await repository.listAccounts({ search: 'ghosh', limit: 20 });
    await repository.countAccounts('ghosh');

    const listSql = query.mock.calls[0][0];
    const countSql = query.mock.calls[1][0];
    // The shared predicate is what keeps "there are more" honest about the same set.
    expect(countSql).toContain('portal_user_id ILIKE');
    expect(listSql).toContain('portal_user_id ILIKE');
    expect(query.mock.calls[1][1]).toEqual(['ghosh']);
  });
});
