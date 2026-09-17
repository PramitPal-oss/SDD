import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default(
    'postgresql://employee_transfer:employee_transfer@localhost:5432/employee_transfer'
  ),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  EMPLOYEE_IMPORT_MAX_FILE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  EMPLOYEE_IMPORT_MAX_ROWS: z.coerce.number().int().positive().default(10_000),
  // Portal session authentication (ADR-0001). Off by default: behind the hosting portal, its
  // authentication adapter is the only identity source and no sign-in route is registered.
  PORTAL_SESSION_AUTH_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  PORTAL_SESSION_TTL_HOURS: z.coerce.number().positive().default(8),
  PORTAL_SESSION_COOKIE_SECURE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true')
});

export const env = envSchema.parse(process.env);
