import { Router } from 'express';
import { q } from '../../db/pool.js';
import { actorOf } from '../../middleware/auth.js';

export const meRouter = Router();

meRouter.get('/me', async (req, res) => {
  const me = actorOf(req);
  const mgr = me.managerId ? (await q('SELECT first_name || \' \' || last_name AS name FROM employees WHERE id = $1', [me.managerId]))[0] : null;
  res.json({
    employeeCode: me.code, name: me.name, email: me.email, capabilities: me.capabilities,
    department: me.departmentName, location: me.locationName, role: me.jobRoleName,
    employmentStatus: me.status, benched: me.benched, managerName: mgr?.name ?? null
  });
});

/** Departments, locations and roles, for the pickers on the posting form. */
export const referenceRouter = Router();
referenceRouter.get('/', async (_req, res) => {
  const [departments, locations, roles] = await Promise.all([
    q('SELECT id, code, name FROM departments ORDER BY name'),
    q('SELECT id, code, name FROM locations ORDER BY name'),
    q('SELECT id, code, name FROM job_roles ORDER BY name')
  ]);
  res.json({ departments, locations, roles });
});
