// CAMADA: infrastructure

import helmet from '@fastify/helmet';
import {
  BadRequestException,
  Logger,
  RequestMethod,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { LogController } from 'fastify';
import { randomUUID } from 'node:crypto';
import { IncomingMessage } from 'node:http';
import appConfig from './config/app.config';
import { API_VERSION } from './http/api-version';
import { AllExceptionsFilter } from './http/filters/all-exceptions.filter';
import { DomainExceptionFilter } from './http/filters/domain-exception.filter';
import { buildLoggerOptions, shouldLogRequest } from './logging/logger-options';
import { PKG } from './package-info';

/**
 * An upstream id is only trusted as far as it is inert: it is echoed in logs
 * and in error bodies, so anything that could forge a log entry is discarded
 * in favour of a fresh UUID.
 */
const SAFE_CORRELATION_ID = /^[\w.:-]{1,128}$/;

/** Verbs beyond the CORS-safelisted set must be listed explicitly on Fastify. */
const CORS_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Relaxations Swagger UI needs to render. Applied ONLY while the docs are
 * being served, so the default (strict) policy is what production ships.
 */
const SWAGGER_CSP = {
  directives: {
    defaultSrc: [`'self'`],
    styleSrc: [`'self'`, `'unsafe-inline'`],
    imgSrc: [`'self'`, 'data:', 'validator.swagger.io'],
    scriptSrc: [`'self'`, `https:`, `'unsafe-inline'`],
  },
};

/**
 * The HTTP adapter, built identically for the server and for the e2e suite.
 *
 * Sharing it is the point: a correlation id generated only in main.ts would
 * never be exercised by a test.
 */
export function createHttpAdapter(): FastifyAdapter {
  const adapter = new FastifyAdapter({
    logger: buildLoggerOptions(process.env),

    // Fastify's own request logging emits two lines per request. The
    // onResponse hook below replaces it with one, filtered per route.
    // (The top-level disableRequestLogging flag does the same but is deprecated
    // and goes away in fastify 6.)
    logController: new LogController({ disableRequestLogging: true }),

    genReqId: (req: IncomingMessage) => {
      const header = req.headers['x-request-id'];
      const upstream = Array.isArray(header) ? header[0] : header;

      return upstream && SAFE_CORRELATION_ID.test(upstream)
        ? upstream
        : randomUUID();
    },
    trustProxy: true,
    bodyLimit: 1_048_576,
    // enableShutdownHooks() alone does NOT drain: measured on fastify 5.10,
    // both the default and 'idle' destroy the socket of a request that is
    // still running, so every deploy cuts responses mid-flight. Only `false`
    // waits for the handler to finish.
    //
    // The usual objection to `false` — an idle keep-alive client holding
    // shutdown open — does not apply here: since Node 19, server.close() drops
    // idle connections itself (measured: 1 ms with an idle keep-alive socket).
    forceCloseConnections: false,
  });

  // One line per completed request, on Fastify's lifecycle so no route can be
  // missed. `request.log` is already bound to the id from genReqId, which is
  // the same value the error filters report as correlationId.
  adapter.getInstance().addHook('onResponse', (request, reply, done) => {
    if (shouldLogRequest(request.url)) {
      request.log.info(
        { req: request, res: reply, responseTime: reply.elapsedTime },
        'request completed',
      );
    }
    done();
  });

  return adapter;
}

/**
 * Everything between creating the app and listening on a port.
 *
 * Extracted from main.ts so test/app.e2e-spec.ts exercises the real global
 * prefix, versioning, pipes, filters and security headers instead of a
 * bare-bones app that happens to share the same controllers.
 */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  const logger = new Logger('Bootstrap');

  // Environment validation already ran inside NestFactory.create, so any
  // malformed value aborted startup before a port could be bound.
  const appCfg = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);

  // Without this, SIGTERM kills the process outright and in-flight requests
  // die mid-response on every deploy.
  app.enableShutdownHooks();

  await app.register(helmet, {
    contentSecurityPolicy: appCfg.swaggerEnabled ? SWAGGER_CSP : undefined,
  });

  // No origins configured means no CORS headers at all, which is the safe
  // default: a browser then refuses cross-origin calls.
  if (appCfg.corsOrigins.length > 0) {
    app.enableCors({
      origin: appCfg.corsOrigins.includes('*') ? true : appCfg.corsOrigins,
      methods: CORS_METHODS,
    });
  }

  // Business routes live under /api/v1. The service descriptor and the liveness
  // probe are excluded: both are consumed by infrastructure (load balancers,
  // orchestrators, smoke checks) that must not track the API namespace.
  app.setGlobalPrefix('api', {
    exclude: [
      { path: '/', method: RequestMethod.GET },
      { path: 'health', method: RequestMethod.GET },
    ],
  });

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: String(API_VERSION),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      // Strip fields not declared on the DTO.
      whitelist: true,
      // Reject explicitly instead of silently dropping: an extra field is
      // usually a client bug or a mass-assignment attempt.
      forbidNonWhitelisted: true,
      // Instantiate the DTO class (required for class-transformer's @Type).
      transform: true,
      transformOptions: {
        // Do NOT enable. Implicit conversion turns "abc" into NaN and any
        // non-empty string into `true`. Use an explicit @Type() on the DTO.
        enableImplicitConversion: false,
      },
      exceptionFactory: (errors) =>
        new BadRequestException({
          // The code is the stable contract and stays in English; the message
          // is what a human reads, so it follows the rest of the API into pt-BR.
          code: 'VALIDATION.INVALID_PAYLOAD',
          message: 'Payload inválido.',
          details: errors.map((e) => ({
            field: e.property,
            constraints: Object.values(e.constraints ?? {}),
          })),
        }),
    }),
  );

  // Order matters: Nest evaluates filters from most specific to most generic,
  // walking the registration list backwards. The catch-all goes first so the
  // domain filter still wins for DomainError.
  app.useGlobalFilters(new AllExceptionsFilter(), new DomainExceptionFilter());

  // An OpenAPI document enumerates every endpoint and payload shape, so it is
  // withheld in production by default. SWAGGER_ENABLED overrides that in both
  // directions — see config/swagger-enabled.ts.
  if (appCfg.swaggerEnabled) {
    // Identity comes from package.json so a fork only renames the package.
    // User-facing documentation text is written in pt-BR.
    const config = new DocumentBuilder()
      .setTitle(PKG.name)
      .setDescription(PKG.description)
      .setVersion(PKG.version)
      .build();

    SwaggerModule.setup(
      'api/v1',
      app,
      () => SwaggerModule.createDocument(app, config),
      { jsonDocumentUrl: 'api/v1/openapi.json' },
    );

    // Logged on every boot: the realistic failure mode is leaving the docs on
    // after an investigation, and a recurring warning is what surfaces that.
    if (appCfg.nodeEnv === 'production') {
      logger.warn(
        'Swagger HABILITADO em produção via SWAGGER_ENABLED. Isso expõe o contrato completo da API — desative após a averiguação.',
      );
    } else {
      logger.log('Swagger disponível em /api/v1');
    }
  }
}
