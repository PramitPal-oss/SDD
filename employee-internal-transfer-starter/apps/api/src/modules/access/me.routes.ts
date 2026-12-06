import { Router } from 'express';
import { q } from '../../db/pool.js';
import { actorOf } from '../../middleware/auth.js';

export const meRouter = Router();

meRouter.get('/me', async (req, res) => {
  const me = actorOf(req);
  // The departments this person may post for (BR-004.1): a manager their own, HR the ones they serve.
  const postable = await q(
    `SELECT DISTINCT d.id, d.code, d.name FROM departments d
      WHERE (d.id = $2 AND $3::boolean)
         OR d.id IN (SELECT department_id FROM hr_assignments WHERE hr_employee_id = $1)
      ORDER BY d.name`,
    [me.id, me.departmentId, me.isManager]
  );
  const mgr = me.managerId ? (await q('SELECT first_name || \' \' || last_name AS name FROM employees WHERE id = $1', [me.managerId]))[0] : null;
  res.json({
    employeeCode: me.code, name: me.name, email: me.email, capabilities: me.capabilities,
    department: me.departmentName, location: me.locationName, role: me.jobRoleName,
    employmentStatus: me.status, benched: me.benched, managerName: mgr?.name ?? null,
    postableDepartments: postable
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
