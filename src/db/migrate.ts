import { migrate } from 'drizzle-orm/postgres-js/migrator';

import { logger } from '@core/logger/index.js';

import { db, queryClient } from './client.js';

async function main(): Promise<void> {
  logger.info('Running database migrations...');
  await migrate(db, { migrationsFolder: './src/db/migrations' });
  logger.info('Migrations complete.');
  await queryClient.end();
}

main().catch((err) => {
  logger.error({ err }, 'Migration failed');
  process.exit(1);
});
