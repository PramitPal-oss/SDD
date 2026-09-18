import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createEmployeeDirectoryRouter } from './features/employee-directory/employee-directory.routes.js';
import { EmployeeDirectoryService } from './features/employee-directory/employee-directory.service.js';
import type {
  EmployeeDirectoryRepository,
  EmployeeOrgProfile,
  EmployeeRelationFacts
} from './features/employee-directory/employee-directory.types.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

const pramitProfile: EmployeeOrgProfile = {
  employeeId: 'E005',
  name: 'Pramit Pal',
  email: 'pramit.pal@example.com',
  employmentStatus: 'ACTIVE',
  location: { code: 'KOL', name: 'Kolkata' },
  department: { code: 'RND', name: 'Research & Development' },
  role: { code: 'SOFTWARE_ENGINEER', name: 'Software Engineer' },
  reportingManager: { employeeId: 'E003', name: 'Aditya Saha' },
  assignedHr: { employeeId: 'E004', name: 'Ankita Dutta' },
  assignedHrvp: { employeeId: 'E002', name: 'Sanjana Ghosh' }
};

const pramitRelations: EmployeeRelationFacts = {
  employeeId: 'emp-pramit',
  portalUserId: 'portal-pramit',
  managerEmployeeId: 'emp-aditya',
  hrEmployeeId: 'emp-ankita',
  hrvpEmployeeId: 'emp-sanjana'
};

function buildRepository(overrides: Partial<EmployeeDirectoryRepository> = {}): EmployeeDirectoryRepository {
  return {
    findViewerByPortalUserId: jest.fn<EmployeeDirectoryRepository['findViewerByPortalUserId']>()
      .mockResolvedValue({ employeeId: 'emp-aditya', portalUserId: 'portal-aditya', roles: ['EMPLOYEE', 'MANAGER'] }),
    findProfileByPortalUserId: jest.fn<EmployeeDirectoryRepository['findProfileByPortalUserId']>()
      .mockResolvedValue({ profile: pramitProfile, relations: pramitRelations }),
    findProfileByEmployeeCode: jest.fn<EmployeeDirectoryRepository['findProfileByEmployeeCode']>()
      .mockResolvedValue({ profile: pramitProfile, relations: pramitRelations }),
    listVisibleFor: jest.fn<EmployeeDirectoryRepository['listVisibleFor']>().mockResolvedValue([]),
    countVisibleFor: jest.fn<EmployeeDirectoryRepository['countVisibleFor']>().mockResolvedValue(0),
    ...overrides
  } as EmployeeDirectoryRepository;
}

function testApp(repository: EmployeeDirectoryRepository) {
  const app = express();
  app.use(express.json());
  const identity: RequestHandler = (req, _res, next) => {
    if (req.header('x-test-user')) req.portalIdentity = { userId: req.header('x-test-user')!, permissions: [] };
    next();
  };
  app.use(identity);
  app.use('/api/v1/employees', createEmployeeDirectoryRouter(
    new EmployeeDirectoryService(repository),
    [requirePortalIdentity]
  ));
  app.use(errorHandler);
  return app;
}

const viewer = (employeeId: string | null, roles: string[], portalUserId = 'portal-x') =>
  jest.fn<EmployeeDirectoryRepository['findViewerByPortalUserId']>()
    .mockResolvedValue({ employeeId, portalUserId, roles });

describe('employee-organisation-mapping.API01-API03 contract', () => {
  it('requires authentication on every endpoint', async () => {
    const app = testApp(buildRepository());
    expect((await request(app).get('/api/v1/employees/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/employees')).status).toBe(401);
    expect((await request(app).get('/api/v1/employees/E005')).status).toBe(401);
  });

  // UT11 — the complete organisational mapping is what the Employee Details screen renders.
  it('API01 returns the signed-in employee’s full organisational mapping', async () => {
    const response = await request(testApp(buildRepository()))
      .get('/api/v1/employees/me')
      .set('x-test-user', 'portal-pramit');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      employeeId: 'E005',
      location: { name: 'Kolkata' },
      department: { name: 'Research & Development' },
      role: { name: 'Software Engineer' },
      reportingManager: { name: 'Aditya Saha' },
      assignedHr: { name: 'Ankita Dutta' },
      assignedHrvp: { name: 'Sanjana Ghosh' },
      accessBasis: 'SELF'
    });
  });

  it('API01 returns 404 when the portal identity maps to no employee record', async () => {
    const repository = buildRepository({
      findProfileByPortalUserId: jest.fn<EmployeeDirectoryRepository['findProfileByPortalUserId']>()
        .mockResolvedValue(null)
    });
    const response = await request(testApp(repository)).get('/api/v1/employees/me').set('x-test-user', 'portal-ghost');
    expect(response.status).toBe(404);
  });

  it('API03 lets the reporting manager open the record and states the basis', async () => {
    const response = await request(testApp(buildRepository()))
      .get('/api/v1/employees/E005')
      .set('x-test-user', 'portal-aditya');
    expect(response.status).toBe(200);
    expect(response.body.accessBasis).toBe('MANAGER');
  });

  it.each([
    ['the assigned HR', 'emp-ankita', ['EMPLOYEE', 'HR'], 'HR'],
    ['the department HRVP', 'emp-sanjana', ['EMPLOYEE', 'HRVP'], 'HRVP'],
    ['the organisation-level authority', 'emp-rohan', ['CRO'], 'CRO']
  ])('API03 allows %s', async (_who, employeeId, roles, basis) => {
    const repository = buildRepository({ findViewerByPortalUserId: viewer(employeeId, roles as string[]) });
    const response = await request(testApp(repository)).get('/api/v1/employees/E005').set('x-test-user', 'portal-x');
    expect(response.status).toBe(200);
    expect(response.body.accessBasis).toBe(basis);
  });
});

describe('employee-data-access-control.API-level refusals', () => {
  // employee-data-access-control.UT06/UT07/UT08/UT15 — an account is not access. Every unrelated caller is refused by the API itself.
  it.each([
    ['an unrelated employee', 'emp-stranger', ['EMPLOYEE']],
    ['a manager of another team', 'emp-other-manager', ['EMPLOYEE', 'MANAGER']],
    ['an HR user of another department', 'emp-other-hr', ['EMPLOYEE', 'HR']],
    ['the employee-data administrator', 'emp-admin', ['SUPER_ADMIN']]
  ])('refuses %s', async (_who, employeeId, roles) => {
    const repository = buildRepository({ findViewerByPortalUserId: viewer(employeeId, roles as string[]) });
    const response = await request(testApp(repository)).get('/api/v1/employees/E005').set('x-test-user', 'portal-x');
    expect(response.status).toBe(404);
    expect(JSON.stringify(response.body)).not.toMatch(/Pramit|Kolkata|pramit\.pal|Ankita|Aditya/);
  });

  /*
   * employee-data-access-control.UT09 — an inaccessible employee and a non-existent employee answer identically, so the endpoint
   * cannot be used to discover which employee identifiers exist.
   */
  it('answers identically for an inaccessible employee and an unknown employee', async () => {
    const inaccessible = buildRepository({ findViewerByPortalUserId: viewer('emp-stranger', ['EMPLOYEE']) });
    const unknown = buildRepository({
      findViewerByPortalUserId: viewer('emp-stranger', ['EMPLOYEE']),
      findProfileByEmployeeCode: jest.fn<EmployeeDirectoryRepository['findProfileByEmployeeCode']>()
        .mockResolvedValue(null)
    });
    const first = await request(testApp(inaccessible)).get('/api/v1/employees/E005').set('x-test-user', 'portal-x');
    const second = await request(testApp(unknown)).get('/api/v1/employees/E999').set('x-test-user', 'portal-x');
    expect(first.status).toBe(second.status);
    expect(first.body).toEqual(second.body);
  });

  it('refuses a portal identity that maps to no employee record', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: jest.fn<EmployeeDirectoryRepository['findViewerByPortalUserId']>()
        .mockResolvedValue(null)
    });
    const response = await request(testApp(repository)).get('/api/v1/employees/E005').set('x-test-user', 'portal-ghost');
    expect(response.status).toBe(403);
  });

  it('API02 returns only what the repository scoped to this viewer', async () => {
    const repository = buildRepository({
      countVisibleFor: jest.fn<EmployeeDirectoryRepository['countVisibleFor']>().mockResolvedValue(1),
      listVisibleFor: jest.fn<EmployeeDirectoryRepository['listVisibleFor']>().mockResolvedValue([
        {
          employeeId: 'E005',
          name: 'Pramit Pal',
          department: pramitProfile.department,
          location: pramitProfile.location,
          role: pramitProfile.role,
          reportingManager: pramitProfile.reportingManager,
          assignedHr: pramitProfile.assignedHr,
          accessBasis: 'MANAGER'
        }
      ])
    });
    const response = await request(testApp(repository)).get('/api/v1/employees').set('x-test-user', 'portal-aditya');
    expect(response.status).toBe(200);
    expect(response.body.employees).toHaveLength(1);
    expect(repository.listVisibleFor).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: 'emp-aditya' }),
      expect.objectContaining({ search: '', limit: expect.any(Number) })
    );
    expect(response.body).toMatchObject({ total: 1, truncated: false });
  });

  it('hides internal failure detail behind a safe 500', async () => {
    const repository = buildRepository({
      listVisibleFor: jest.fn<EmployeeDirectoryRepository['listVisibleFor']>()
        .mockRejectedValue(new Error('relation "employee_org_assignments" does not exist'))
    });
    const response = await request(testApp(repository)).get('/api/v1/employees').set('x-test-user', 'portal-aditya');
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('employee_org_assignments');
  });
});
