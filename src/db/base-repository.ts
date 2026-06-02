import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';

import { db, type DB, type Transaction } from './client.js';

export type Executor = DB | Transaction;

export interface ListOptions {
  where?: SQL | undefined;
  limit?: number;
  offset?: number;
  orderBy?: SQL | SQL[];
}

/**
 * Generic base repository providing CRUD + pagination + soft-delete helpers.
 * Tables are expected to follow the `baseColumns` convention (id, deletedAt, ...).
 */
export abstract class BaseRepository<
  TTable extends PgTable & {
    id: PgColumn;
    deletedAt: PgColumn;
    createdAt: PgColumn;
  },
> {
  protected constructor(protected readonly table: TTable) {}

  protected exec(tx?: Executor): Executor {
    return tx ?? db;
  }

  /** Combine an optional filter with the "not soft-deleted" predicate. */
  protected aliveFilter(extra?: SQL): SQL {
    const alive = isNull(this.table.deletedAt);
    return extra ? (and(alive, extra) as SQL) : alive;
  }

  async findById(id: string, tx?: Executor): Promise<TTable['$inferSelect'] | null> {
    const rows = await this.exec(tx)
      .select()
      .from(this.table as PgTable)
      .where(and(eq(this.table.id, id), isNull(this.table.deletedAt)))
      .limit(1);
    return (rows[0] as TTable['$inferSelect'] | undefined) ?? null;
  }

  async list(options: ListOptions = {}, tx?: Executor): Promise<TTable['$inferSelect'][]> {
    const filter = this.aliveFilter(options.where);
    let q = this.exec(tx)
      .select()
      .from(this.table as PgTable)
      .where(filter)
      .$dynamic();

    if (options.orderBy) {
      const ob = Array.isArray(options.orderBy) ? options.orderBy : [options.orderBy];
      q = q.orderBy(...ob);
    } else {
      q = q.orderBy(desc(this.table.createdAt));
    }
    if (options.limit !== undefined) q = q.limit(options.limit);
    if (options.offset !== undefined) q = q.offset(options.offset);

    return (await q) as TTable['$inferSelect'][];
  }

  async count(where?: SQL, tx?: Executor): Promise<number> {
    const filter = this.aliveFilter(where);
    const result = await this.exec(tx)
      .select({ count: sql<number>`count(*)::int` })
      .from(this.table as PgTable)
      .where(filter);
    return Number(result[0]?.count ?? 0);
  }

  async create(values: TTable['$inferInsert'], tx?: Executor): Promise<TTable['$inferSelect']> {
    const rows = await this.exec(tx)
      .insert(this.table as PgTable)
      .values(values)
      .returning();
    return rows[0] as TTable['$inferSelect'];
  }

  async update(
    id: string,
    values: Partial<TTable['$inferInsert']>,
    tx?: Executor,
  ): Promise<TTable['$inferSelect'] | null> {
    const rows = await this.exec(tx)
      .update(this.table as PgTable)
      .set(values)
      .where(and(eq(this.table.id, id), isNull(this.table.deletedAt)))
      .returning();
    return (rows[0] as TTable['$inferSelect'] | undefined) ?? null;
  }

  async softDelete(id: string, tx?: Executor): Promise<boolean> {
    const rows = await this.exec(tx)
      .update(this.table as PgTable)
      .set({ deletedAt: new Date() } as Partial<TTable['$inferInsert']>)
      .where(and(eq(this.table.id, id), isNull(this.table.deletedAt)))
      .returning({ id: this.table.id });
    return rows.length > 0;
  }

  async hardDelete(id: string, tx?: Executor): Promise<boolean> {
    const rows = await this.exec(tx)
      .delete(this.table as PgTable)
      .where(eq(this.table.id, id))
      .returning({ id: this.table.id });
    return rows.length > 0;
  }
}

export function orderColumn(column: PgColumn, direction: 'asc' | 'desc'): SQL {
  return direction === 'asc' ? asc(column) : desc(column);
}
