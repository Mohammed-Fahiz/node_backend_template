import bcrypt from 'bcrypt';

import { env } from '@config/env.js';
import { logger } from '@core/logger/index.js';

import { db, queryClient } from '../client.js';
import { users } from '../schema/users.js';

async function seed(): Promise<void> {
  logger.info('Seeding database...');
  const passwordHash = await bcrypt.hash('Admin@1234', env.BCRYPT_ROUNDS);
  await db
    .insert(users)
    .values({
      email: 'admin@example.com',
      name: 'Admin',
      passwordHash,
      role: 'admin',
    })
    .onConflictDoNothing();
  logger.info('Seed complete.');
  await queryClient.end();
}

seed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
