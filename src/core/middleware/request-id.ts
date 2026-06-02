import type { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';

export async function registerRequestId(app: FastifyInstance): Promise<void> {
  app.addHook('onRequest', async (request, reply) => {
    const incoming = request.headers['x-request-id'];
    const id =
      typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 128
        ? incoming
        : nanoid(16);
    (request as { id: string }).id = id;
    void reply.header('x-request-id', id);
  });
}
