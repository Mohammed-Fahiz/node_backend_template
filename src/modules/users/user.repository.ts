import { and, eq, ilike, isNull, or, type SQL } from 'drizzle-orm';

import { BaseRepository, orderColumn, type Executor } from '@db/base-repository.js';
import { users, type UserRow } from '@db/schema/users.js';

import type { ListUsersQuery } from './user.schema.js';

export class UserRepository extends BaseRepository<typeof users> {
  constructor() {
    super(users);
  }

  async findByEmail(email: string, tx?: Executor): Promise<UserRow | null> {
    const rows = await this.exec(tx)
      .select()
      .from(users)
      .where(and(eq(users.email, email.toLowerCase()), isNull(users.deletedAt)))
      .limit(1);
    return rows[0] ?? null;
  }

  async paginate(
    query: ListUsersQuery,
    tx?: Executor,
  ): Promise<{ items: UserRow[]; total: number }> {
    const conditions: SQL[] = [];
    if (query.role) conditions.push(eq(users.role, query.role));
    if (query.search) {
      const term = `%${query.search}%`;
      const searchExpr = or(ilike(users.name, term), ilike(users.email, term));
      if (searchExpr) conditions.push(searchExpr);
    }
    const where = conditions.length ? and(...conditions) : undefined;

    const sortColumnMap = {
      createdAt: users.createdAt,
      name: users.name,
      email: users.email,
    } as const;
    const sortCol = sortColumnMap[query.sortBy];

    const [items, total] = await Promise.all([
      this.list(
        {
          where,
          orderBy: orderColumn(sortCol, query.sortOrder),
          limit: query.pageSize,
          offset: (query.page - 1) * query.pageSize,
        },
        tx,
      ),
      this.count(where, tx),
    ]);

    return { items, total };
  }
}

export const userRepository = new UserRepository();
