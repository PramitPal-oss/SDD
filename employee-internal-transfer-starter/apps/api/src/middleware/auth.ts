import { createHash } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { q } from '../db/pool.js';
import { AppError, forbidden } from '../lib/errors.js';
import { now } from '../lib/clock.js';
import { hasCapability, loadActor, type Actor, type Capability } from '../modules/access/actor.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { actor?: Actor } }
}

export const SESSION_COOKIE = 'portal_session';

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** Resolves the session cookie to the signed-in person. Deny by default. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  const rows = await q(
    'SELECT employee_id FROM sessions WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > $2',
    [hashToken(token), now()]
  );
  const actor = rows[0] ? await loadActor(rows[0].employee_id) : null;
  if (!actor || actor.status === 'INACTIVE') throw new AppError(401, 'UNAUTHENTICATED', 'Your session has ended. Sign in again.');
  req.actor = actor;
  next();
};

export const requireCapability = (...wanted: Capability[]): RequestHandler => (req, _res, next) => {
  if (!req.actor || !hasCapability(req.actor, ...wanted)) throw forbidden();
  next();
};

/** The signed-in person. Only used behind requireAuth. */
export const actorOf = (req: Request): Actor => {
  if (!req.actor) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  return req.actor;
};
