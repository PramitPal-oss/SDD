import request from 'supertest';
import { app } from './app.js';

describe('API infrastructure', () => {
  it('returns a healthy response', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      service: 'employee-internal-transfer-api'
    });
  });

  it('returns a controlled 404 for an unknown route', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('NOT_FOUND');
  });
});
