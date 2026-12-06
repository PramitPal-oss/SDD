import { app } from './app.js';
import { env } from './config/env.js';
import { db } from './db/pool.js';
import { closeExpiredPostings } from './modules/postings/postings.lifecycle.js';
import { processDueTransfers } from './modules/transfers/transfers.service.js';

const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}  (API docs: /api/docs)`);
});

// Closing dates and effective dates are applied on a timer as well as whenever progress is read.
const sweep = setInterval(() => {
  closeExpiredPostings().then(() => processDueTransfers()).catch((error: unknown) => {
    console.error('Scheduled sweep failed', error instanceof Error ? error.message : error);
  });
}, env.SWEEP_INTERVAL_SECONDS * 1000);

async function shutdown(signal: string) {
  console.log(`${signal} received. Shutting down.`);
  clearInterval(sweep);
  server.close(async () => {
    await db.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
