import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

import { ERROR_CODES, HTTP_STATUS } from '@core/constants/index.js';
import { AppError } from '@core/errors/index.js';
import { errorResponse } from '@core/utils/response.js';

interface PgError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
}

function isPgError(err: unknown): err is PgError {
  return err instanceof Error && typeof (err as PgError).code === 'string';
}

export async function globalErrorHandler(
  error: Error,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const requestId = request.id;

  // Zod validation (also handled by zod type provider, this is a safety net)
  if (error instanceof ZodError) {
    request.log.warn({ err: error, requestId }, 'Validation error');
    await reply
      .code(HTTP_STATUS.UNPROCESSABLE_ENTITY)
      .send(
        errorResponse(
          'Validation failed',
          ERROR_CODES.VALIDATION_ERROR,
          error.flatten(),
          requestId,
        ),
      );
    return;
  }

  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      request.log.error({ err: error, requestId }, error.message);
    } else {
      request.log.warn({ err: error, requestId }, error.message);
    }
    await reply
      .code(error.statusCode)
      .send(errorResponse(error.message, error.code, error.details, requestId));
    return;
  }

  // Fastify built-in validation errors (when not using zod type provider for some routes)
  const fastifyErr = error as Error & { statusCode?: number; validation?: unknown };
  if (fastifyErr.validation) {
    request.log.warn({ err: fastifyErr, requestId }, 'Fastify validation error');
    await reply
      .code(HTTP_STATUS.UNPROCESSABLE_ENTITY)
      .send(
        errorResponse(
          'Validation failed',
          ERROR_CODES.VALIDATION_ERROR,
          fastifyErr.validation,
          requestId,
        ),
      );
    return;
  }

  if (fastifyErr.statusCode === HTTP_STATUS.TOO_MANY_REQUESTS) {
    await reply
      .code(HTTP_STATUS.TOO_MANY_REQUESTS)
      .send(errorResponse('Too many requests', ERROR_CODES.RATE_LIMIT, undefined, requestId));
    return;
  }

  // Postgres errors
  if (isPgError(error)) {
    request.log.error({ err: error, requestId }, 'Database error');
    if (error.code === '23505') {
      await reply
        .code(HTTP_STATUS.CONFLICT)
        .send(
          errorResponse(
            'Resource already exists',
            ERROR_CODES.CONFLICT,
            { detail: error.detail, constraint: error.constraint },
            requestId,
          ),
        );
      return;
    }
  }

  request.log.error({ err: error, requestId }, 'Unhandled error');
  const statusCode = fastifyErr.statusCode ?? HTTP_STATUS.INTERNAL_SERVER_ERROR;
  await reply
    .code(statusCode)
    .send(
      errorResponse(
        statusCode >= 500 ? 'Internal server error' : error.message,
        ERROR_CODES.INTERNAL_ERROR,
        undefined,
        requestId,
      ),
    );
}

export async function notFoundHandler(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await reply
    .code(HTTP_STATUS.NOT_FOUND)
    .send(
      errorResponse(
        `Route ${request.method} ${request.url} not found`,
        ERROR_CODES.NOT_FOUND,
        undefined,
        request.id,
      ),
    );
}
