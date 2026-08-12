// Set before AppModule is imported: the config namespace is built when the
// module initialises, and these two drive branches the suite asserts on.
process.env.LOG_LEVEL = 'silent';
process.env.CORS_ORIGINS = 'https://app.example.com';

import { Test, TestingModule } from '@nestjs/testing';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from './../src/app.module';
import {
  configureApp,
  createHttpAdapter,
} from './../src/shared/infrastructure/bootstrap';

// Read independently of the app's own resolution, so a silently-failing read
// inside the app (which would fall back to '0.0.0') fails this test instead of
// passing a loose semver-shape assertion.
const EXPECTED_APP_VERSION = (
  JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
    version: string;
  }
).version;

describe('System endpoints (e2e)', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app =
      moduleFixture.createNestApplication<NestFastifyApplication>(
        createHttpAdapter(),
      );

    // The same call main.ts makes. Anything asserted below therefore reflects
    // the deployed configuration, not a test-only assembly.
    await configureApp(app);

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('/ (GET) returns the service descriptor', async () => {
    const res = await app.inject({ method: 'GET', url: '/' });

    expect(res.statusCode).toBe(200);

    const body = JSON.parse(res.payload) as {
      version: number;
      appVersion: string;
      health: string;
      uptime: number;
    };

    expect(body.version).toBe(1);
    expect(body.appVersion).toBe(EXPECTED_APP_VERSION);
    expect(body.health).toBe('ok');
    expect(typeof body.uptime).toBe('number');
  });

  it('/health (GET)', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);

    const body = JSON.parse(res.payload) as { status: string; uptime: number };
    expect(body.status).toBe('ok');
    expect(typeof body.uptime).toBe('number');
  });

  it('serves the OpenAPI document under the /api/v1 prefix', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/openapi.json',
    });

    expect(res.statusCode).toBe(200);

    const doc = JSON.parse(res.payload) as {
      info: { title: string; description: string; version: string };
    };
    expect(doc.info.version).toBe(EXPECTED_APP_VERSION);
  });

  it('sends helmet security headers', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('reflects a configured CORS origin and rejects an unlisted one', async () => {
    const allowed = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://app.example.com' },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://app.example.com',
    );

    const denied = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.example.com' },
    });
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  describe('unknown routes', () => {
    it('answer in the standard error envelope', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/nope' });

      expect(res.statusCode).toBe(404);

      const body = JSON.parse(res.payload) as {
        statusCode: number;
        code: string;
        message: string;
        path: string;
        correlationId: string;
        timestamp: string;
      };

      expect(body.statusCode).toBe(404);
      expect(body.code).toBe('HTTP.404');
      expect(body.path).toBe('/api/v1/nope');
      expect(body.correlationId).toEqual(expect.any(String));
    });

    it('echo a well-formed upstream correlation id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/nope',
        headers: { 'x-request-id': 'trace-from-the-gateway' },
      });

      const body = JSON.parse(res.payload) as { correlationId: string };
      expect(body.correlationId).toBe('trace-from-the-gateway');
    });

    it('discard a malformed upstream correlation id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/nope',
        headers: { 'x-request-id': 'forged\ninjected log line' },
      });

      const body = JSON.parse(res.payload) as { correlationId: string };
      expect(body.correlationId).not.toContain('injected');
      expect(body.correlationId).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
