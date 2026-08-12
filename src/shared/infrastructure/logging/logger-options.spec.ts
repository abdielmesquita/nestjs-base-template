// CAMADA: infrastructure

import pino from 'pino';
import { Writable } from 'node:stream';
import { buildLoggerOptions, shouldLogRequest } from './logger-options';

describe('shouldLogRequest', () => {
  it.each([
    '/health',
    '/',
    '/api/v1/openapi.json',
    '/api/v1/things?page=2',
    '/api/v1/swagger-ui-something/real',
  ])('logs %p', (url) => {
    expect(shouldLogRequest(url)).toBe(true);
  });

  it.each([
    '/api/v1/swagger-ui.css',
    '/api/v1/swagger-ui-bundle.js',
    '/api/v1/swagger-ui-standalone-preset.js',
    '/api/v1/swagger-ui-init.js',
    '/favicon.ico',
  ])('skips %p', (url) => {
    expect(shouldLogRequest(url)).toBe(false);
  });

  it('ignores the query string when matching', () => {
    expect(shouldLogRequest('/api/v1/swagger-ui.css?v=2')).toBe(false);
  });
});

describe('buildLoggerOptions', () => {
  it('defaults to info', () => {
    expect(buildLoggerOptions({})).toMatchObject({ level: 'info' });
  });

  it('honours a valid level', () => {
    expect(buildLoggerOptions({ LOG_LEVEL: 'debug' })).toMatchObject({
      level: 'debug',
    });
  });

  it('falls back to info on an unknown level, leaving the rejection to env validation', () => {
    expect(buildLoggerOptions({ LOG_LEVEL: 'verbose' })).toMatchObject({
      level: 'info',
    });
  });

  it('pretty-prints outside production only', () => {
    expect(buildLoggerOptions({ NODE_ENV: 'production' })).toMatchObject({
      transport: undefined,
    });
    expect(buildLoggerOptions({ NODE_ENV: 'development' })).toMatchObject({
      transport: { target: 'pino-pretty' },
    });
  });
});

describe('the line a request actually produces', () => {
  /** Runs a real pino instance with these options against an in-memory sink. */
  function emit(payload: Record<string, unknown>): Record<string, unknown> {
    const written: string[] = [];
    const sink = new Writable({
      write(chunk, _enc, cb) {
        written.push(String(chunk));
        cb();
      },
    });

    // NODE_ENV=production so there is no transport to move the output off to a
    // worker thread, which would defeat the in-memory sink.
    const options = buildLoggerOptions({
      NODE_ENV: 'production',
    }) as Record<string, unknown>;

    pino(options, sink).info(payload, 'request completed');

    return JSON.parse(written.join('')) as Record<string, unknown>;
  }

  const request = {
    method: 'GET',
    url: '/health',
    ip: '10.0.0.7',
    headers: { authorization: 'Bearer super-secret', host: 'api.example.com' },
  };
  const reply = { statusCode: 200 };

  it('keeps only method, url and client address from the request', () => {
    const line = emit({ req: request, res: reply, responseTime: 3 });

    expect(line.req).toEqual({
      method: 'GET',
      url: '/health',
      remoteAddress: '10.0.0.7',
    });
    expect(line.res).toEqual({ statusCode: 200 });
    expect(line.responseTime).toBe(3);
  });

  it('never carries the Authorization header', () => {
    const line = emit({ req: request, res: reply });

    expect(JSON.stringify(line)).not.toContain('super-secret');
  });

  it('stays far below the 1.1 KB the default serializers produced', () => {
    const size = JSON.stringify(
      emit({ req: request, res: reply, responseTime: 3 }),
    ).length;

    expect(size).toBeLessThan(250);
  });
});
