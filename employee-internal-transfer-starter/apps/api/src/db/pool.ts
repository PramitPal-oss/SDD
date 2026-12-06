import pg from 'pg';
import { env } from '../config/env.js';

// DATE columns are read as plain 'YYYY-MM-DD' strings, so a calendar date never shifts with the time zone.
pg.types.setTypeParser(1082, (value: string) => value);
// NUMERIC columns (experience in years) are read as numbers.
pg.types.setTypeParser(1700, (value: string) => Number(value));

export const db = new pg.Pool({ connectionString: env.DATABASE_URL });

export type Row = Record<string, any>;

/** Runs one statement and returns its rows. */
export async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}

export interface Tx {
  q<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs after the transaction commits (for example, sending emails). A failure here never undoes it. */
  afterCommit(fn: () => Promise<void>): void;
}

/** Runs the work in one transaction: all of it commits, or none of it does. */
export async function withTx<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await db.connect();
  const later: Array<() => Promise<void>> = [];
  try {
    await client.query('BEGIN');
    const result = await work({
      q: async <R = Row>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as R[],
      afterCommit: (fn) => { later.push(fn); }
    });
    await client.query('COMMIT');
    for (const fn of later) {
      try { await fn(); } catch (error) { console.error('Post-commit step failed', error instanceof Error ? error.name : error); }
    }
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
