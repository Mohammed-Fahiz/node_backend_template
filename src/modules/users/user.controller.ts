import type { FastifyReply, FastifyRequest } from 'fastify';

import { HTTP_STATUS } from '@core/constants/index.js';
import { paginatedResponse, successResponse } from '@core/utils/response.js';

import { toUserPublic, toUserPublicList } from './user.mapper.js';
import type { CreateUserInput, ListUsersQuery, UpdateUserInput } from './user.schema.js';
import { userService } from './user.service.js';

/**
 * Controllers accept the loose Fastify request/reply types because Zod (via the
 * type provider) has already validated and parsed body/params/query before this
 * handler runs. Casting here is therefore safe and keeps controllers reusable
 * across routes.
 */
export const userController = {
  async create(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await userService.create(req.body as CreateUserInput);
    await reply.code(HTTP_STATUS.CREATED).send(successResponse(toUserPublic(user)));
  },

  async getById(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { id } = req.params as { id: string };
    const user = await userService.getById(id);
    await reply.send(successResponse(toUserPublic(user)));
  },

  async me(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const user = await userService.getById(req.user.sub);
    await reply.send(successResponse(toUserPublic(user)));
  },

  async list(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const query = req.query as ListUsersQuery;
    const { items, total } = await userService.list(query);
    await reply.send(paginatedResponse(toUserPublicList(items), query.page, query.pageSize, total));
  },

  async update(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { id } = req.params as { id: string };
    const body = req.body as UpdateUserInput;
    const user = await userService.update(id, body);
    await reply.send(successResponse(toUserPublic(user)));
  },

  async remove(req: FastifyRequest, reply: FastifyReply): Promise<void> {
    const { id } = req.params as { id: string };
    await userService.remove(id);
    await reply.code(HTTP_STATUS.NO_CONTENT).send();
  },
};
