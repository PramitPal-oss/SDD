/**
 * Resets the local demo database to an empty organisation, ready for a live employee import.
 *
 *   npm run demo:reset -w apps/api              shows what would be deleted, changes nothing
 *   npm run demo:reset -w apps/api -- --yes     performs the reset
 *
 * The SQL itself is in `reset-demo-data.sql` and can be run directly with psql. This wrapper adds
 * what a destructive script run in front of an audience needs: it refuses a database that does not
 * look local, it shows the row counts before asking, and it prints the state it leaves behind.
 *
 * LOCAL DEMO ONLY. See the header of the .sql file for what is removed and what is kept.
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { env } from '../src/config/env.js';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const SQL_FILE = resolve(scriptDir, 'reset-demo-data.sql');

/** Emptied by the reset, in the order a reader cares about rather than the order they truncate. */
const CLEARED_TABLES = [
  'employees',
  'employee_roles',
  'department_hr_assignments',
  'employee_transfer_requests',
  'transfer_approval_actions',
  'transfer_downstream_activities',
  'transfer_notifications',
  'portal_sessions'
] as const;

/** Untouched by the reset. Counted so the run can show they survived. */
const PRESERVED_TABLES = ['departments', 'locations', 'job_positions', 'roles'] as const;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'postgres', 'employee-transfer-postgres']);

function hostOf(connectionString: string): string {
  try {
    return new URL(connectionString).hostname;
  } catch {
    // A libpq key/value connection string rather than a URL. Unknown host, so treat it as remote.
    return '';
  }
}

async function countRows(pool: Pool, tables: readonly string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const table of tables) {
    // Table names come from the fixed lists above, never from input.
    const result = await pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM ${table}`);
    counts.set(table, Number(result.rows[0]?.count ?? 0));
  }
  return counts;
}

function report(title: string, counts: Map<string, number>): void {
  const width = Math.max(...[...counts.keys()].map((name) => name.length));
  console.log(`\n${title}`);
  for (const [table, count] of counts) {
    console.log(`  ${table.padEnd(width)}  ${count.toLocaleString()}`);
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const confirmed = args.includes('--yes');
  const forced = args.includes('--force');

  const host = hostOf(env.DATABASE_URL);
  if (!LOCAL_HOSTS.has(host) && !forced) {
    console.error(
      `\nRefusing to reset: ${host ? `"${host}"` : 'this connection string'} is not a known local host.\n` +
      'This script deletes every employee and every transfer journey. If that is genuinely what\n' +
      'you want against this database, re-run with --force.\n'
    );
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString: env.DATABASE_URL });
  try {
    report(confirmed ? 'Before the reset' : 'Would be emptied', await countRows(pool, CLEARED_TABLES));

    if (!confirmed) {
      report('Would be kept', await countRows(pool, PRESERVED_TABLES));
      console.log(
        '\nNothing has been changed. Re-run with --yes to perform the reset:\n' +
        '  npm run demo:reset -w apps/api -- --yes\n'
      );
      return;
    }

    await pool.query(await readFile(SQL_FILE, 'utf8'));

    report('After the reset', await countRows(pool, CLEARED_TABLES));
    report('Kept', await countRows(pool, PRESERVED_TABLES));
    console.log(
      '\nThe organisation is empty apart from the Super Administrator, and the next transfer\n' +
      'request will be TRF-000001. Sign in as local-super-admin (Priya Nair) to import employees.\n'
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('\nReset failed. The database is unchanged: the script runs in one transaction.\n');
  console.error(error);
  process.exitCode = 1;
});
