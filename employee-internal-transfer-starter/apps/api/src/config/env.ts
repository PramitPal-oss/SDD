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
  DEV_AUTH_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  DEV_AUTH_USER_ID: z.string().min(1).default('local-admin'),
  DEV_AUTH_PERMISSIONS: z.string().default('employee.import')
});

export const env = envSchema.parse(process.env);
