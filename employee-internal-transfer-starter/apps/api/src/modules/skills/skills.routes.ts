import { Router } from 'express';
import { z } from 'zod';
import { q } from '../../db/pool.js';
import { AppError, notFound, parse } from '../../lib/errors.js';
import { requireCapability } from '../../middleware/auth.js';

export const skillsRouter = Router();
export const adminSkillsRouter = Router();

export const skillKey = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();
const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ');

const shape = (r: Record<string, any>) => ({ id: r.id, name: r.name, retired: r.retired });
const nameSchema = z.string().trim().min(1, 'Name is required.').max(60, 'Name must be 60 characters or fewer.');

skillsRouter.get('/', async (req, res) => {
  const includeRetired = req.query.includeRetired === 'true';
  const rows = await q(`SELECT id, name, retired FROM skills ${includeRetired ? '' : 'WHERE NOT retired'} ORDER BY name_key`);
  res.json({ items: rows.map(shape), total: rows.length });
});

adminSkillsRouter.use(requireCapability('SUPER_ADMIN'));

adminSkillsRouter.post('/', async (req, res) => {
  const { name } = parse(z.object({ name: nameSchema }), req.body);
  try {
    const rows = await q('INSERT INTO skills (name, name_key) VALUES ($1, $2) RETURNING id, name, retired', [cleanName(name), skillKey(name)]);
    res.status(201).json(shape(rows[0]!));
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new AppError(409, 'SKILL_EXISTS', 'A skill with this name already exists.');
    throw error;
  }
});

adminSkillsRouter.patch('/:id', async (req, res) => {
  const body = parse(z.object({ name: nameSchema.optional(), retired: z.boolean().optional() })
    .refine((b) => b.name !== undefined || b.retired !== undefined, 'Give a name or retired.'), req.body);
  const id = String(req.params.id);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await q('SELECT 1 FROM skills WHERE id = $1', [id]))[0]) throw notFound('SKILL_NOT_FOUND', 'Skill not found.');
  try {
    const rows = await q(
      `UPDATE skills SET name = COALESCE($2, name), name_key = COALESCE($3, name_key), retired = COALESCE($4, retired)
        WHERE id = $1 RETURNING id, name, retired`,
      [id, body.name ? cleanName(body.name) : null, body.name ? skillKey(body.name) : null, body.retired ?? null]
    );
    res.json(shape(rows[0]!));
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new AppError(409, 'SKILL_EXISTS', 'A skill with this name already exists.');
    throw error;
  }
});
