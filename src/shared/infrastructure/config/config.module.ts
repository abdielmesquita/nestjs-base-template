// CAMADA: infrastructure

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import appConfig from './app.config';
import { validate } from './env.validation';

/**
 * Loads .env, validates the cross-cutting environment once at boot, and
 * publishes the `app` namespace.
 *
 * Global so modules need not re-import it; module-specific configuration still
 * arrives through ConfigModule.forFeature in the owning module, keeping secrets
 * scoped to the module that needs them.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate,
      load: [appConfig],
      cache: true,
    }),
  ],
})
export class AppConfigModule {}
