// Applies every migration to the test database before any test runs.
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

module.exports = async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL
    || 'postgresql://employee_transfer:employee_transfer@localhost:5432/employee_transfer_test';
  const dir = path.resolve(__dirname, '../migrations');
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
    }
  } finally {
    await client.end();
  }
};
