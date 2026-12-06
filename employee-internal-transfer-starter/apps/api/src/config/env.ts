import 'dotenv/config';
import { z } from 'zod';

const bool = (fallback: 'true' | 'false') =>
  z.enum(['true', 'false']).default(fallback).transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default(
    'postgresql://employee_transfer:employee_transfer@localhost:5432/employee_transfer'
  ),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  EMPLOYEE_IMPORT_MAX_FILE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  EMPLOYEE_IMPORT_MAX_ROWS: z.coerce.number().int().positive().default(10_000),
  // Demonstration sign-in (ADR-0001). Off by default: behind the hosting portal its identity replaces this.
  PORTAL_SESSION_AUTH_ENABLED: bool('false'),
  PORTAL_SESSION_TTL_HOURS: z.coerce.number().positive().default(8),
  PORTAL_SESSION_COOKIE_SECURE: bool('false'),
  // Email goes to a local catcher (Mailpit) in the demonstration.
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_FROM: z.string().default('Internal Mobility <no-reply@portal.local>'),
  // How often closing dates and due transfers are applied. They are also applied whenever data is read.
  SWEEP_INTERVAL_SECONDS: z.coerce.number().int().positive().default(60)
});

export const env = envSchema.parse(process.env);
