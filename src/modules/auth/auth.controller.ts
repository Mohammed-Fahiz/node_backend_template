import type { FastifyReply, FastifyRequest } from 'fastify';

import { COOKIE_NAMES, HTTP_STATUS } from '@core/constants/index.js';
import { AuthenticationError } from '@core/errors/index.js';
import { successResponse } from '@core/utils/response.js';
import { toUserPublic } from '@modules/users/user.mapper.js';
import { userService } from '@modules/users/user.service.js';

import { env } from '@config/env.js';

import type { LoginInput, RegisterInput } from './auth.schema.js';
import { authService } from './auth.service.js';

function setAuthCookies(reply: FastifyReply, accessToken: string, refreshToken: string): void {
  reply.setCookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain: env.COOKIE_DOMAIN,
  });
  reply.setCookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain: env.COOKIE_DOMAIN,
  });
}

function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, { path: '/' });
  reply.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, { path: '/' });
}

function authContext(req: FastifyRequest): { ip?: string; userAgent?: string } {
  const ua = req.headers['user-agent'];
  return {
    ip: req.ip,
    userAgent: typeof ua === 'string' ? ua : undefined,
  };
}

export const authController = {
  async register(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = req.body as RegisterInput;
    const result = await authService.register(body, authContext(req));
    setAuthCookies(reply, result.accessToken, result.refreshToken);
    await reply.code(HTTP_STATUS.CREATED).send(
      successResponse({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn,
        user: toUserPublic(result.user),
      }),
    );
  },

  async login(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const body = req.body as LoginInput;
    const result = await authService.login(body, authContext(req));
    setAuthCookies(reply, result.accessToken, result.refreshToken);
    await reply.send(
      successResponse({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn,
        user: toUserPublic(result.user),
      }),
    );
  },

  async refresh(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const bodyToken = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
    const cookieToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    const token = bodyToken ?? cookieToken;
    if (!token) throw new AuthenticationError('Missing refresh token');

    const result = await authService.refresh(token, authContext(req));
    setAuthCookies(reply, result.accessToken, result.refreshToken);
    await reply.send(
      successResponse({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn,
      }),
    );
  },

  async logout(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const cookieToken = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    await authService.logout(cookieToken, req.user.sub);
    clearAuthCookies(reply);
    await reply.send(successResponse({ message: 'Logged out' }));
  },

  async me(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await userService.getById(req.user.sub);
    await reply.send(successResponse(toUserPublic(user)));
  },
};
