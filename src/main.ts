// CAMADA: infrastructure

import { ConfigType } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import {
  configureApp,
  createHttpAdapter,
} from './shared/infrastructure/bootstrap';
import appConfig from './shared/infrastructure/config/app.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    createHttpAdapter(),
    // Startup logs are held until the pino logger below is installed, so no
    // boot line escapes in a different format.
    { bufferLogs: true },
  );

  app.useLogger(app.get(Logger));

  await configureApp(app);

  const appCfg = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);

  // Fastify binds 127.0.0.1 by default; 0.0.0.0 is required inside containers.
  await app.listen({ port: appCfg.port, host: '0.0.0.0' });
}

void bootstrap();
