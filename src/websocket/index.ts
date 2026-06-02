import { logger } from '@core/logger/index.js';
import websocket from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';

/**
 * WebSocket scaffolding. Register namespaced channels here (chat, notifications, presence...).
 * For production scale, place a Redis pub/sub or a broker (NATS/Kafka) behind these handlers
 * so multiple instances can broadcast across the cluster.
 */
export async function registerWebsockets(app: FastifyInstance): Promise<void> {
  await app.register(websocket, {
    options: { maxPayload: 1_048_576 }, // 1 MiB
  });

  app.get('/ws/echo', { websocket: true }, (connection /* , req */) => {
    connection.socket.on('message', (raw: Buffer) => {
      const text = raw.toString();
      logger.debug({ text }, 'ws:echo received');
      connection.socket.send(JSON.stringify({ type: 'echo', payload: text }));
    });
  });

  // Example placeholder: notifications channel — wire to your auth + broker.
  // app.get('/ws/notifications', { websocket: true, onRequest: [authenticate] }, handler);
}
