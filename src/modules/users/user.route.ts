import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { ROLES } from '@core/constants/index.js';
import { authenticate, requireRoles } from '@core/middleware/auth.js';

import { userController } from './user.controller.js';
import {
  createUserBodySchema,
  listUsersQuerySchema,
  updateUserBodySchema,
  userIdParamSchema,
  userResponseSchema,
  usersListResponseSchema,
} from './user.schema.js';

export async function userRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    '/me',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Get current authenticated user',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        response: { 200: userResponseSchema },
      },
    },
    userController.me,
  );

  r.get(
    '/',
    {
      onRequest: [authenticate, requireRoles(ROLES.ADMIN)],
      schema: {
        tags: ['Users'],
        summary: 'List users (paginated)',
        security: [{ bearerAuth: [] }],
        querystring: listUsersQuerySchema,
        response: { 200: usersListResponseSchema },
      },
    },
    userController.list,
  );

  r.get(
    '/:id',
    {
      onRequest: [authenticate, requireRoles(ROLES.ADMIN)],
      schema: {
        tags: ['Users'],
        summary: 'Get user by id',
        security: [{ bearerAuth: [] }],
        params: userIdParamSchema,
        response: { 200: userResponseSchema },
      },
    },
    userController.getById,
  );

  r.post(
    '/',
    {
      onRequest: [authenticate, requireRoles(ROLES.ADMIN)],
      schema: {
        tags: ['Users'],
        summary: 'Create user',
        security: [{ bearerAuth: [] }],
        body: createUserBodySchema,
        response: { 201: userResponseSchema },
      },
    },
    userController.create,
  );

  r.patch(
    '/:id',
    {
      onRequest: [authenticate, requireRoles(ROLES.ADMIN)],
      schema: {
        tags: ['Users'],
        summary: 'Update user',
        security: [{ bearerAuth: [] }],
        params: userIdParamSchema,
        body: updateUserBodySchema,
        response: { 200: userResponseSchema },
      },
    },
    userController.update,
  );

  r.delete(
    '/:id',
    {
      onRequest: [authenticate, requireRoles(ROLES.ADMIN)],
      schema: {
        tags: ['Users'],
        summary: 'Soft-delete user',
        security: [{ bearerAuth: [] }],
        params: userIdParamSchema,
        response: { 204: z.null() },
      },
    },
    userController.remove,
  );
}
