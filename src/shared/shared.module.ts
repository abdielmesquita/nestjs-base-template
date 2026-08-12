// CAMADA: infrastructure

import { Global, Module } from '@nestjs/common';
import { CLOCK } from './application/ports/clock.port';
import { ID_GENERATOR } from './application/ports/id-generator.port';
import { SystemClock } from './infrastructure/adapters/system-clock';
import { UuidIdGenerator } from './infrastructure/adapters/uuid-id-generator';

/**
 * Binds the shared kernel ports to their real implementations.
 *
 * Without this, CLOCK and ID_GENERATOR are tokens nothing satisfies, and the
 * first use case to inject one fails at runtime with an unresolved dependency.
 *
 * Global for the same reason AppConfigModule is: these are cross-cutting and
 * requiring every feature module to import them would be pure ceremony.
 *
 * TRANSACTION_MANAGER and DOMAIN_EVENT_PUBLISHER are deliberately absent —
 * both need a database, and that choice belongs to the project, not here.
 */
@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: UuidIdGenerator },
  ],
  exports: [CLOCK, ID_GENERATOR],
})
export class SharedModule {}
