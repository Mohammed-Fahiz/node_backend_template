import { logger } from '@core/logger/index.js';

/**
 * Job system scaffolding.
 *
 * Recommended:
 * - BullMQ (Redis) for general queues
 * - pg-boss for Postgres-backed queues
 * - cron for scheduled tasks
 *
 * Pattern:
 *   1. Define a Job interface with `name` + `data`.
 *   2. Define a Handler registered in a queue.
 *   3. Schedule via a Producer; consume via a Worker process.
 *   4. Keep workers in a separate entry-point so they scale independently from HTTP.
 */
export interface Job<TData = unknown> {
  name: string;
  data: TData;
}

export type JobHandler<TData = unknown> = (job: Job<TData>) => Promise<void>;

const handlers = new Map<string, JobHandler>();

export function registerJob<TData>(name: string, handler: JobHandler<TData>): void {
  handlers.set(name, handler as JobHandler);
  logger.debug({ job: name }, 'Job registered');
}

export async function runJob<TData>(job: Job<TData>): Promise<void> {
  const handler = handlers.get(job.name);
  if (!handler) throw new Error(`No handler registered for job '${job.name}'`);
  await handler(job);
}
