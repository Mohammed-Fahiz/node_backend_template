import { and, eq, gt, isNull } from 'drizzle-orm';

import { db } from '@db/client.js';
import { refreshTokens, type NewRefreshTokenRow, type RefreshTokenRow } from '@db/schema/users.js';

export class RefreshTokenRepository {
  async create(values: NewRefreshTokenRow): Promise<RefreshTokenRow> {
    const [row] = await db.insert(refreshTokens).values(values).returning();
    return row!;
  }

  async findActiveByHash(tokenHash: string): Promise<RefreshTokenRow | null> {
    const rows = await db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.tokenHash, tokenHash),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async revoke(id: string, replacedById?: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date(), replacedById: replacedById ?? null })
      .where(eq(refreshTokens.id, id));
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }
}

export const refreshTokenRepository = new RefreshTokenRepository();
