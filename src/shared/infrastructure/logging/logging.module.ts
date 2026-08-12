// CAMADA: infrastructure

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

/**
 * Routes Nest's own Logger through the pino instance Fastify already owns.
 *
 * `useExisting` rather than letting nestjs-pino configure pino-http: that runs
 * as Nest middleware, and Nest applies the global prefix to middleware routes.
 * Since every controller here is excluded from the /api prefix, request logging
 * silently covered only unmatched routes and Swagger assets. Fastify's own
 * lifecycle runs before any prefix, so it cannot miss a route.
 *
 * See createHttpAdapter() for the pino options and the onResponse hook that
 * emits the request line.
 */
@Module({
  imports: [LoggerModule.forRoot({ useExisting: true })],
})
export class LoggingModule {}
