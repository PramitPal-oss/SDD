import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { as, closeDb, resetDb } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(resetDb);
afterAll(closeDb);

describe('sample workbook', () => {
  it('imports cleanly and gives the demo its people', async () => {
    const file = await readFile(resolve(process.cwd(), '../../sample-data/employee-import-sample.xlsx'));
    const res = await (await as('E900')).post('/api/v1/admin/employees/import').attach('file', file, 'sample.xlsx');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ imported: 32, benchCount: 3 });
    const caps = async (code: string) => (await (await as(code.toLowerCase().replace('e', 'E'))).get('/api/v1/me')).body.capabilities;
    expect(await caps('E001')).toContain('CEO');
    expect(await caps('E011')).toContain('HR');
    expect(await caps('E010')).toContain('HRVP');
    expect(await caps('E020')).toContain('MANAGER');
    const served = await q(`SELECT d.name d, l.name l, e.employee_code h FROM hr_assignments a JOIN departments d ON d.id=a.department_id JOIN locations l ON l.id=a.location_id JOIN employees e ON e.id=a.hr_employee_id ORDER BY 1`);
    expect(served.length).toBeGreaterThanOrEqual(6);
  });
});
