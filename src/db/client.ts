import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { env, isProd } from '@config/env.js';
import { logger } from '@core/logger/index.js';

import * as schema from './schema/index.js';

export const queryClient = postgres(env.DATABASE_URL, {
  max: env.DATABASE_POOL_MAX,
  idle_timeout: 20,
  max_lifetime: 60 * 30,
  onnotice: isProd ? () => undefined : (n) => logger.debug({ notice: n }, 'pg notice'),
});

export const db = drizzle(queryClient, {
  schema,
  logger: !isProd,
});

export type DB = typeof db;
export type Transaction = Parameters<Parameters<DB['transaction']>[0]>[0];

export async function closeDatabase(): Promise<void> {
  await queryClient.end({ timeout: 5 });
}

export async function pingDatabase(): Promise<boolean> {
  try {
    await queryClient`select 1`;
    return true;
  } catch {
    return false;
  }
}
