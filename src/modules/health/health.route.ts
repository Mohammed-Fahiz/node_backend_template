import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { pingDatabase } from '@db/client.js';

const healthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  uptime: z.number(),
  timestamp: z.string(),
  checks: z.object({
    database: z.enum(['up', 'down']),
  }),
});

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  const r = app.withTypeProvider<ZodTypeProvider>();

  r.get(
    '/health',
    {
      schema: {
        tags: ['Health'],
        summary: 'Liveness + readiness probe',
        response: { 200: healthSchema, 503: healthSchema },
      },
    },
    async (_req, reply) => {
      const dbUp = await pingDatabase();
      const body = {
        status: dbUp ? ('ok' as const) : ('degraded' as const),
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        checks: { database: dbUp ? ('up' as const) : ('down' as const) },
      };
      return reply.code(dbUp ? 200 : 503).send(body);
    },
  );
}
