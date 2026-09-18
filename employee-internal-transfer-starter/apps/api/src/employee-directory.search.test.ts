import { jest } from '@jest/globals';
import {
  DEFAULT_DIRECTORY_RESULTS,
  EmployeeDirectoryService,
  MAX_DIRECTORY_RESULTS
} from './features/employee-directory/employee-directory.service.js';
import { PostgresEmployeeDirectoryRepository } from './features/employee-directory/employee-directory.repository.js';
import type {
  EmployeeDirectoryRepository,
  ViewerContext
} from './features/employee-directory/employee-directory.types.js';
import type { Pool } from 'pg';

const viewer: ViewerContext = {
  employeeId: 'emp-aditya',
  portalUserId: 'portal-aditya',
  roles: ['EMPLOYEE', 'MANAGER']
};

function buildRepository(overrides: Partial<EmployeeDirectoryRepository> = {}): EmployeeDirectoryRepository {
  return {
    findViewerByPortalUserId: jest.fn<EmployeeDirectoryRepository['findViewerByPortalUserId']>()
      .mockResolvedValue(viewer),
    findProfileByPortalUserId: jest.fn<EmployeeDirectoryRepository['findProfileByPortalUserId']>()
      .mockResolvedValue(null),
    findProfileByEmployeeCode: jest.fn<EmployeeDirectoryRepository['findProfileByEmployeeCode']>()
      .mockResolvedValue(null),
    listVisibleFor: jest.fn<EmployeeDirectoryRepository['listVisibleFor']>().mockResolvedValue([]),
    countVisibleFor: jest.fn<EmployeeDirectoryRepository['countVisibleFor']>().mockResolvedValue(0),
    ...overrides
  } as EmployeeDirectoryRepository;
}

/**
 * employee-organisation-mapping.T14 — the employee directory is searched and bounded on the server.
 *
 * An organisation-level authority may see every employee, so after an import an unbounded list is
 * hundreds of rows and grows with every employee added.
 */
describe('employee-organisation-mapping.T14 directory search', () => {
  it('UT35 — trims the term and applies the default bound', async () => {
    const repository = buildRepository();
    await new EmployeeDirectoryService(repository).listVisible('portal-aditya', '  kolkata  ');
    expect(repository.listVisibleFor).toHaveBeenCalledWith(viewer, {
      search: 'kolkata',
      limit: DEFAULT_DIRECTORY_RESULTS
    });
    expect(repository.countVisibleFor).toHaveBeenCalledWith(viewer, 'kolkata');
  });

  it('UT36 — caps the page size however large a limit is asked for', async () => {
    const repository = buildRepository();
    await new EmployeeDirectoryService(repository).listVisible('portal-aditya', '', 10_000);
    expect(repository.listVisibleFor).toHaveBeenCalledWith(
      viewer,
      expect.objectContaining({ limit: MAX_DIRECTORY_RESULTS })
    );
  });

  it('UT37 — reports the total so the screen can say the list is truncated', async () => {
    const repository = buildRepository({
      countVisibleFor: jest.fn<EmployeeDirectoryRepository['countVisibleFor']>().mockResolvedValue(501)
    });
    const result = await new EmployeeDirectoryService(repository).listVisible('portal-aditya');
    expect(result).toMatchObject({ total: 501, truncated: true, employees: [] });
  });

  it('refuses a portal identity that maps to no employee record before searching', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: jest.fn<EmployeeDirectoryRepository['findViewerByPortalUserId']>()
        .mockResolvedValue(null)
    });
    await expect(new EmployeeDirectoryService(repository).listVisible('portal-ghost'))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.listVisibleFor).not.toHaveBeenCalled();
  });
});

describe('employee-organisation-mapping.T14 directory query construction', () => {
  function createPool() {
    const query = jest.fn<(sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>>()
      .mockResolvedValue({ rows: [] });
    return { pool: { query } as unknown as Pool, query };
  }

  it('UT38 — applies the visibility predicate and the filter in one query', async () => {
    const { pool, query } = createPool();
    await new PostgresEmployeeDirectoryRepository(pool).listVisibleFor(viewer, {
      search: 'kolkata',
      limit: 25
    });

    const [sql, params] = query.mock.calls[0];
    // An employee the viewer may not see is never read, searched or counted.
    expect(sql).toContain('manager_employee_id');
    expect(sql).toContain('hr_employee_id');
    expect(sql).toContain('ILIKE');
    expect(sql).toContain('LIMIT $6');
    expect(params).toEqual(['emp-aditya', 'portal-aditya', false, false, 'kolkata', 25]);
    expect(sql).not.toContain('kolkata');
  });

  it('UT38 — counts with the same visibility and search predicates as the page', async () => {
    const { pool, query } = createPool();
    const repository = new PostgresEmployeeDirectoryRepository(pool);
    await repository.listVisibleFor(viewer, { search: 'kolkata', limit: 25 });
    await repository.countVisibleFor(viewer, 'kolkata');

    const [listSql] = query.mock.calls[0];
    const [countSql, countParams] = query.mock.calls[1];
    for (const fragment of ['manager_employee_id', 'hr_employee_id', 'ILIKE']) {
      expect(listSql).toContain(fragment);
      expect(countSql).toContain(fragment);
    }
    expect(countParams).toEqual(['emp-aditya', 'portal-aditya', false, false, 'kolkata']);
  });

  it('UT39 — an organisation-level authority is scoped by the same query, not by a separate path', async () => {
    const { pool, query } = createPool();
    await new PostgresEmployeeDirectoryRepository(pool).listVisibleFor(
      { employeeId: 'emp-rohan', portalUserId: 'portal-rohan', roles: ['CRO'] },
      { search: '', limit: 25 }
    );
    // The CRO flag is a parameter to the shared predicate; there is no unbounded branch.
    expect(query.mock.calls[0][1]).toEqual(['emp-rohan', 'portal-rohan', true, false, '', 25]);
    expect(query.mock.calls[0][0]).toContain('LIMIT $6');
  });
});
