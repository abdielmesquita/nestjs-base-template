// CAMADA: infrastructure

import { registerAs } from '@nestjs/config';
import { parseCorsOrigins } from './cors-origins';
import { isSwaggerEnabled } from './swagger-enabled';

export const APP_CONFIG_NAMESPACE = 'app';

/**
 * Cross-cutting configuration namespace.
 *
 * This is the shape a module namespace copies: `registerAs('<module>', ...)`,
 * registered with ConfigModule.forFeature in the owning module and injected as
 * ConfigType<typeof <module>Config>. Secrets never leave the module that needs
 * them.
 */
export default registerAs(APP_CONFIG_NAMESPACE, () => ({
  nodeEnv: process.env.NODE_ENV,
  port: Number(process.env.PORT ?? 3000),
  // LOG_LEVEL is deliberately absent: the logger is built before the
  // application exists, so it reads the environment through
  // logging/logger-options.ts instead. Exposing it here too would be dead.
  //
  // Both resolved by policy rules rather than read directly: they fail closed
  // on unrecognised values and are covered by their own specs.
  swaggerEnabled: isSwaggerEnabled(process.env),
  corsOrigins: parseCorsOrigins(process.env),
}));
