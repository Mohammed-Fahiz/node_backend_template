import { createHash, randomBytes } from 'node:crypto';

import jwt from 'jsonwebtoken';

import { env } from '@config/env.js';
import { AuthenticationError, ConflictError } from '@core/errors/index.js';
import type { AuthUser } from '@core/middleware/auth.js';
import { verifyPassword } from '@core/security/password.js';
import { userRepository, type UserRepository } from '@modules/users/user.repository.js';
import { userService, type UserService } from '@modules/users/user.service.js';

import type { LoginInput, RegisterInput } from './auth.schema.js';
import { refreshTokenRepository, type RefreshTokenRepository } from './refresh-token.repository.js';

export interface TokensIssued {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  refreshTokenId: string;
}

export interface AuthContext {
  ip?: string;
  userAgent?: string;
}

function parseDurationToSeconds(input: string): number {
  const m = /^(\d+)\s*(s|m|h|d)?$/.exec(input.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  const unit = m[2] ?? 's';
  const mult: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return n * (mult[unit] ?? 1);
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export class AuthService {
  constructor(
    private readonly users: UserService = userService,
    private readonly usersRepo: UserRepository = userRepository,
    private readonly refreshRepo: RefreshTokenRepository = refreshTokenRepository,
  ) {}

  async register(
    input: RegisterInput,
    ctx: AuthContext,
  ): Promise<TokensIssued & { user: import('@db/schema/users.js').UserRow }> {
    const existing = await this.usersRepo.findByEmail(input.email);
    if (existing) throw new ConflictError('Email already in use');

    const user = await this.users.create({
      email: input.email,
      name: input.name,
      password: input.password,
      role: 'user',
    });

    const tokens = await this.issueTokens(user.id, user.email, user.role, ctx);
    return { ...tokens, user };
  }

  async login(
    input: LoginInput,
    ctx: AuthContext,
  ): Promise<TokensIssued & { user: import('@db/schema/users.js').UserRow }> {
    const user = await this.usersRepo.findByEmail(input.email);
    if (!user) throw new AuthenticationError('Invalid email or password');
    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) throw new AuthenticationError('Invalid email or password');

    const tokens = await this.issueTokens(user.id, user.email, user.role, ctx);
    return { ...tokens, user };
  }

  async logout(refreshToken: string | undefined, userId?: string): Promise<void> {
    if (refreshToken) {
      const found = await this.refreshRepo.findActiveByHash(hashToken(refreshToken));
      if (found) await this.refreshRepo.revoke(found.id);
    } else if (userId) {
      await this.refreshRepo.revokeAllForUser(userId);
    }
  }

  async refresh(refreshToken: string, ctx: AuthContext): Promise<TokensIssued> {
    let decoded: { sub: string };
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
    } catch {
      throw new AuthenticationError('Invalid refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await this.refreshRepo.findActiveByHash(tokenHash);
    if (!stored || stored.userId !== decoded.sub) {
      // Possible token reuse: revoke all sessions for safety
      await this.refreshRepo.revokeAllForUser(decoded.sub);
      throw new AuthenticationError('Refresh token reuse detected');
    }

    const user = await this.usersRepo.findById(decoded.sub);
    if (!user) throw new AuthenticationError('User no longer exists');

    const newTokens = await this.issueTokens(user.id, user.email, user.role, ctx);
    await this.refreshRepo.revoke(stored.id, newTokens.refreshTokenId);
    return newTokens;
  }

  private async issueTokens(
    userId: string,
    email: string,
    role: 'admin' | 'user',
    ctx: AuthContext,
  ): Promise<TokensIssued> {
    const payload: AuthUser = { sub: userId, email, role };
    const accessExpiresIn = parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN);
    const refreshExpiresIn = parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN);

    const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
      expiresIn: accessExpiresIn,
    });

    const jti = randomBytes(24).toString('hex');
    const refreshToken = jwt.sign({ sub: userId, jti }, env.JWT_REFRESH_SECRET, {
      expiresIn: refreshExpiresIn,
    });

    const stored = await this.refreshRepo.create({
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + refreshExpiresIn * 1000),
      userAgent: ctx.userAgent ?? null,
      ip: ctx.ip ?? null,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresIn,
      refreshTokenId: stored.id,
    };
  }
}

export const authService = new AuthService();
export { hashToken };
