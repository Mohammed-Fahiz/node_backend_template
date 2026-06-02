import { env } from '@config/env.js';
import { logger } from '@core/logger/index.js';
import { globalErrorHandler, notFoundHandler } from '@core/middleware/error-handler.js';
import { registerRequestId } from '@core/middleware/request-id.js';
import { authRoutes } from '@modules/auth/auth.route.js';
import { healthRoutes } from '@modules/health/health.route.js';
import { userRoutes } from '@modules/users/user.route.js';
import { registerSecurity } from '@plugins/security.js';
import { registerSwagger } from '@plugins/swagger.js';
import Fastify, { type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

import { registerWebsockets } from '@/websocket/index.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger,
    trustProxy: true,
    disableRequestLogging: false,
    requestIdHeader: 'x-request-id',
    bodyLimit: 1_048_576, // 1 MiB
    ajv: { customOptions: { removeAdditional: 'all', coerceTypes: true } },
  }) as unknown as FastifyInstance;

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler(globalErrorHandler);
  app.setNotFoundHandler(notFoundHandler);

  await registerRequestId(app);
  await registerSecurity(app);
  await registerSwagger(app);
  await registerWebsockets(app);

  // Public routes
  await app.register(healthRoutes);

  // Versioned API
  await app.register(
    async (api) => {
      await api.register(authRoutes, { prefix: '/auth' });
      await api.register(userRoutes, { prefix: '/users' });
    },
    { prefix: env.API_PREFIX },
  );

  await app.ready();
  return app;
}
