import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { q } from '../../db/pool.js';
import { AppError, forbidden, notFound, parse } from '../../lib/errors.js';
import { now } from '../../lib/clock.js';
import { SESSION_COOKIE, actorOf, hashToken, readCookie, requireAuth } from '../../middleware/auth.js';
import { loadActor } from '../access/actor.js';

export const authRouter = Router();

const gate = (_req: unknown, _res: unknown, next: () => void) => {
  if (!env.PORTAL_SESSION_AUTH_ENABLED) throw new AppError(503, 'AUTH_DISABLED', 'Sign-in is switched off.');
  next();
};

const cookieOptions = () =>
  `Path=/; HttpOnly; SameSite=Lax${env.PORTAL_SESSION_COOKIE_SECURE ? '; Secure' : ''}`;

authRouter.get('/accounts', gate, async (req, res) => {
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rows = await q(
    `SELECT e.portal_user_id, e.first_name, e.last_name, e.employee_code, d.name AS department,
            COALESCE((SELECT array_agg(p.role) FROM portal_roles p WHERE p.employee_id = e.id), '{}') AS roles
       FROM employees e JOIN departments d ON d.id = e.department_id
      WHERE e.employment_status <> 'INACTIVE'
        AND ($1 = '' OR (e.first_name || ' ' || e.last_name) ILIKE '%' || $1 || '%' OR e.employee_code ILIKE $1 || '%')
      ORDER BY e.first_name, e.last_name LIMIT 200`,
    [search]
  );
  res.json({
    items: rows.map((r) => ({
      userId: r.portal_user_id, displayName: `${r.first_name} ${r.last_name}`, employeeCode: r.employee_code,
      department: r.department, roles: r.roles
    })),
    total: rows.length
  });
});

authRouter.post('/session', gate, async (req, res) => {
  const { userId } = parse(z.object({ userId: z.string().min(1) }), req.body);
  const rows = await q('SELECT id, employment_status FROM employees WHERE portal_user_id = $1', [userId]);
  if (!rows[0]) throw notFound('ACCOUNT_NOT_FOUND', 'No such account.');
  if (rows[0].employment_status === 'INACTIVE') throw forbidden('This account is not active.', 'ACCOUNT_NOT_ACTIVE');
  const token = randomBytes(32).toString('hex');
  const expires = new Date(now().getTime() + env.PORTAL_SESSION_TTL_HOURS * 3600_000);
  await q('INSERT INTO sessions (token_hash, employee_id, expires_at) VALUES ($1, $2, $3)', [hashToken(token), rows[0].id, expires]);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; ${cookieOptions()}; Max-Age=${Math.floor(env.PORTAL_SESSION_TTL_HOURS * 3600)}`);
  res.status(201).json(sessionBody((await loadActor(rows[0].id))!));
});

authRouter.get('/session', requireAuth, (req, res) => {
  res.json(sessionBody(actorOf(req)));
});

authRouter.delete('/session', async (req, res) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await q('UPDATE sessions SET revoked_at = $2 WHERE token_hash = $1', [hashToken(token), now()]);
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; ${cookieOptions()}; Max-Age=0`);
  res.status(204).end();
});

export function sessionBody(actor: NonNullable<ReturnType<typeof actorOf>>) {
  return { userId: actor.portalUserId, employeeCode: actor.code, displayName: actor.name, capabilities: actor.capabilities };
}
