import { db, type DB, type Transaction } from './client.js';

/**
 * Run `fn` inside a database transaction. If a transaction is already provided,
 * reuse it (no nested BEGIN).
 */
export async function withTransaction<T>(
  fn: (tx: Transaction) => Promise<T>,
  existing?: Transaction,
): Promise<T> {
  if (existing) return fn(existing);
  return (db as DB).transaction(async (tx) => fn(tx));
}
