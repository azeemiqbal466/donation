import { connectDatabase, disconnectDatabase } from './config/db.ts';
import { ensureSystemDefaults } from './seedDefaults.ts';

async function runSeed() {
  try {
    await connectDatabase();
    await ensureSystemDefaults();
    console.log('[Seed] Categories, payment configurations, and environment admin check completed.');
  } catch (err) {
    console.error('[Seed] Error:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

runSeed();
