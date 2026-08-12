// CAMADA: infrastructure

import { FastifyReply, FastifyRequest, FastifyServerOptions } from 'fastify';
import { LOG_LEVELS } from '../config/env.validation';

/**
 * Static assets of the Swagger UI. One page view produces four of them, each
 * otherwise costing a log line as long as a real request.
 */
const IGNORED_PATHS = /\/swagger-ui[\w.-]*$|\/favicon\.ico$/;

/** Whether a completed request is worth a log line. */
export function shouldLogRequest(url: string): boolean {
  return !IGNORED_PATHS.test(url.split('?')[0]);
}

/**
 * Options for the pino instance Fastify creates.
 *
 * Read from `env` rather than from the app config namespace because the
 * adapter is built before the application exists. An invalid LOG_LEVEL still
 * aborts startup with the validation message — this only keeps pino from
 * throwing a worse one first.
 */
export function buildLoggerOptions(
  env: NodeJS.ProcessEnv,
): FastifyServerOptions['logger'] {
  const level = env.LOG_LEVEL ?? '';

  return {
    level: (LOG_LEVELS as readonly string[]).includes(level) ? level : 'info',

    // Defence in depth: the serializers below never emit headers, but a
    // hand-written log call elsewhere might.
    redact: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
    ],

    // The default serializers carry every request and response header, which
    // on this service means ~1.1 KB per line, most of it the constant CSP
    // string. Measured: the lean shape below costs a third of the CPU.
    serializers: {
      req: (request: FastifyRequest) => ({
        method: request.method,
        url: request.url,
        remoteAddress: request.ip,
      }),
      res: (reply: FastifyReply) => ({ statusCode: reply.statusCode }),
    },

    // Raw JSON in production, where a collector parses it; human-readable
    // everywhere else. The transport runs in a worker thread, so formatting
    // never costs the event loop that serves requests.
    transport:
      env.NODE_ENV === 'production'
        ? undefined
        : {
            target: 'pino-pretty',
            options: { singleLine: true, translateTime: 'SYS:HH:MM:ss.l' },
          },
  };
}
