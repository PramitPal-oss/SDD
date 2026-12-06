import { anon, closeDb } from '../../../test/helpers.js';
import { openApiDocument } from './openapi.js';

afterAll(closeDb);

describe('API documentation (Swagger)', () => {
  it('serves the OpenAPI document and the Swagger page without signing in', async () => {
    const json = await anon().get('/api/docs.json');
    expect(json.status).toBe(200);
    expect(json.body.openapi).toBe('3.0.3');
    const page = await anon().get('/api/docs/');
    expect(page.status).toBe(200);
    expect(page.text).toContain('swagger-ui');
  });

  it('describes every endpoint of the API index', async () => {
    const wanted = [
      'POST /api/v1/auth/session', 'GET /api/v1/me', 'GET /api/v1/skills', 'POST /api/v1/admin/skills', 'PATCH /api/v1/admin/skills/{id}',
      'POST /api/v1/admin/employees/import', 'GET /api/v1/admin/employees/import-template', 'POST /api/v1/job-postings', 'GET /api/v1/job-postings',
      'POST /api/v1/job-postings/{id}/publish', 'POST /api/v1/job-postings/{id}/withdrawal', 'POST /api/v1/job-postings/{id}/reassignment',
      'GET /api/v1/job-postings/{id}/applicants', 'GET /api/v1/job-openings', 'POST /api/v1/job-openings/{id}/applications',
      'GET /api/v1/manager/decisions', 'POST /api/v1/applications/{id}/manager-decision', 'PATCH /api/v1/applications/{id}/release-date',
      'POST /api/v1/applications/{id}/reminders', 'GET /api/v1/hr/interviews', 'POST /api/v1/applications/{id}/interview-rounds',
      'PATCH /api/v1/applications/{id}/interview-rounds/{roundId}', 'POST /api/v1/applications/{id}/interview-rounds/{roundId}/result',
      'POST /api/v1/applications/{id}/selection', 'GET /api/v1/applications', 'GET /api/v1/applications/{id}', 'POST /api/v1/applications/{id}/withdrawal',
      'POST /api/v1/admin/transfers/process-due', 'GET /api/v1/notifications', 'GET /api/v1/notifications/unread-count', 'POST /api/v1/notifications/read-all',
      'GET /api/v1/hr/notification-failures', 'GET /api/v1/oversight/summary'
    ];
    const have = new Set(Object.entries(openApiDocument.paths).flatMap(([path, ops]) => Object.keys(ops).map((m) => `${m.toUpperCase()} ${path}`)));
    expect(wanted.filter((w) => !have.has(w))).toEqual([]);
  });

  it('only refers to schemas that exist', () => {
    const text = JSON.stringify(openApiDocument);
    const refs = [...text.matchAll(/#\/components\/schemas\/(\w+)/g)].map((m) => m[1]!);
    const known = new Set(Object.keys(openApiDocument.components.schemas));
    expect(refs.filter((r) => !known.has(r))).toEqual([]);
  });
});
