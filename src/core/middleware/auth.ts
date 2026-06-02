import type { FastifyReply, FastifyRequest } from 'fastify';

import type { Role } from '@core/constants/index.js';
import { COOKIE_NAMES } from '@core/constants/index.js';
import { AuthenticationError, AuthorizationError } from '@core/errors/index.js';

export interface AuthUser {
  sub: string;
  email: string;
  role: Role;
  permissions?: string[];
}

// `request.user` is contributed by @fastify/jwt via the FastifyJWT augmentation below.
declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthUser;
    user: AuthUser;
  }
}

/**
 * Verifies an access token from `Authorization: Bearer` header or HttpOnly cookie.
 * Attaches the decoded payload to `request.user`.
 */
export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    const headerToken = request.headers.authorization?.startsWith('Bearer ')
      ? request.headers.authorization.slice(7)
      : undefined;
    const cookieToken = request.cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
    const token = headerToken ?? cookieToken;

    if (!token) throw new AuthenticationError('Missing authentication token');

    const payload = await request.server.jwt.verify<AuthUser>(token);
    request.user = payload;
  } catch (err) {
    if (err instanceof AuthenticationError) throw err;
    throw new AuthenticationError('Invalid or expired token');
  }
}

export function requireRoles(...roles: Role[]) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.user) throw new AuthenticationError();
    if (!roles.includes(request.user.role)) {
      throw new AuthorizationError(`Requires one of roles: ${roles.join(', ')}`);
    }
  };
}

export function requirePermissions(...permissions: string[]) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.user) throw new AuthenticationError();
    const owned = new Set(request.user.permissions ?? []);
    const missing = permissions.filter((p) => !owned.has(p));
    if (missing.length > 0) {
      throw new AuthorizationError(`Missing permissions: ${missing.join(', ')}`);
    }
  };
}
