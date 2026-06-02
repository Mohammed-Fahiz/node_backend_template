import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { authenticate } from '@core/middleware/auth.js';

import { authController } from './auth.controller.js';
import {
  loginBodySchema,
  meResponseSchema,
  messageResponseSchema,
  refreshBodySchema,
  registerBodySchema,
  tokenResponseSchema,
} from './auth.schema.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.post(
    '/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Register a new user',
        body: registerBodySchema,
        response: { 201: tokenResponseSchema },
      },
    },
    authController.register,
  );

  r.post(
    '/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Login with email + password',
        body: loginBodySchema,
        response: { 200: tokenResponseSchema },
      },
    },
    authController.login,
  );

  r.post(
    '/refresh',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Rotate refresh token and issue new tokens',
        body: refreshBodySchema,
        response: {
          200: z.object({
            success: z.literal(true),
            data: z.object({
              accessToken: z.string(),
              refreshToken: z.string(),
              expiresIn: z.number(),
            }),
          }),
        },
      },
    },
    authController.refresh,
  );

  r.post(
    '/logout',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Logout and revoke refresh tokens',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        response: { 200: messageResponseSchema },
      },
    },
    authController.logout,
  );

  r.get(
    '/me',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Get current user',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        response: { 200: meResponseSchema },
      },
    },
    authController.me,
  );
}
