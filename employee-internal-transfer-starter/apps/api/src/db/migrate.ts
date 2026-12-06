import { readdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../../migrations');

/** Applies every migration in filename order. Each one is safe to run again. */
export async function migrate(connectionString: string): Promise<void> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    for (const file of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
      await client.query(await readFile(resolve(dir, file), 'utf8'));
    }
  } finally {
    await client.end();
  }
}
