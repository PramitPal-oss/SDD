import { env } from '../src/config/env.js';
import { migrate } from '../src/db/migrate.js';

await migrate(env.DATABASE_URL);
console.log('Migrations applied.');
