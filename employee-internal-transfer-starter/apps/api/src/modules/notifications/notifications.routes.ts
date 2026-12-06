import { Router } from 'express';
import { q } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { actorOf, requireCapability } from '../../middleware/auth.js';

export const notificationsRouter = Router();

const shape = (r: Record<string, any>) => ({
  id: r.id, type: r.type, title: r.title, body: r.body, link: r.link, read: r.read_at !== null, createdAt: r.created_at
});

notificationsRouter.get('/', async (req, res) => {
  const me = actorOf(req);
  const { limit, offset } = paging(req);
  const unreadOnly = req.query.unread === 'true';
  const where = `recipient_id = $1 ${unreadOnly ? 'AND read_at IS NULL' : ''}`;
  const rows = await q(`SELECT * FROM notifications WHERE ${where} ORDER BY created_at DESC, id LIMIT $2 OFFSET $3`, [me.id, limit, offset]);
  const total = (await q(`SELECT count(*)::int AS n FROM notifications WHERE ${where}`, [me.id]))[0]!.n;
  res.json({ items: rows.map(shape), total });
});

notificationsRouter.get('/unread-count', async (req, res) => {
  const rows = await q('SELECT count(*)::int AS n FROM notifications WHERE recipient_id = $1 AND read_at IS NULL', [actorOf(req).id]);
  res.json({ count: rows[0]!.n });
});

notificationsRouter.post('/read-all', async (req, res) => {
  await q('UPDATE notifications SET read_at = now() WHERE recipient_id = $1 AND read_at IS NULL', [actorOf(req).id]);
  res.status(204).end();
});

notificationsRouter.post('/:id/read', async (req, res) => {
  const id = String(req.params.id);
  const ok = /^[0-9a-f-]{36}$/i.test(id);
  const rows = ok ? await q('UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND recipient_id = $2 RETURNING id', [id, actorOf(req).id]) : [];
  if (!rows[0]) throw notFound('NOTIFICATION_NOT_FOUND', 'Notification not found.');
  res.status(204).end();
});

/** Emails that could not be sent to the employees this HR user is assigned to (BR-010.2). */
export const notificationFailuresRouter = Router();
notificationFailuresRouter.get('/', requireCapability('HR', 'HRVP'), async (req, res) => {
  const me = actorOf(req);
  const { limit, offset } = paging(req);
  const rows = await q(
    `SELECT n.id, n.type, n.email_error, n.created_at, e.first_name || ' ' || e.last_name AS recipient
       FROM notifications n JOIN employees e ON e.id = n.recipient_id
       JOIN employee_effective_hr h ON h.employee_id = n.recipient_id
      WHERE n.email_status = 'FAILED' AND h.hr_id = $1
      ORDER BY n.created_at DESC LIMIT $2 OFFSET $3`,
    [me.id, limit, offset]
  );
  const total = (await q(`SELECT count(*)::int AS n FROM notifications n JOIN employee_effective_hr h ON h.employee_id = n.recipient_id
                           WHERE n.email_status = 'FAILED' AND h.hr_id = $1`, [me.id]))[0]!.n;
  res.json({ items: rows.map((r) => ({ id: r.id, recipient: r.recipient, type: r.type, error: r.email_error, createdAt: r.created_at })), total });
});
