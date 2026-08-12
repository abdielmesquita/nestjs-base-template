// src/shared/infrastructure/shared-infrastructure.module.ts
// CAMADA: infrastructure

import { Global, Module } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import {
  CLOCK,
  DOMAIN_EVENT_PUBLISHER,
  ID_GENERATOR,
  TRANSACTION_MANAGER,
} from '../application/ports';
import { PrismaService } from './persistence/prisma/prisma.service';
import {
  PrismaTransactionContext,
  PrismaTransactionManager,
} from './persistence/prisma/prisma-transaction';
import { InProcessDomainEventPublisher } from './events/in-process-event-publisher';

/**
 * `@Global()` é usado com parcimônia e SÓ para o kernel: transação, relógio,
 * gerador de ID, publisher. Módulo de bounded context NUNCA é global — se
 * fosse, a fronteira entre contextos deixaria de existir na prática.
 *
 * Relógio e gerador de ID são portas por um motivo concreto: sem elas, todo
 * teste que envolve data vira teste com `jest.useFakeTimers()` frágil, e todo
 * agregado criado em teste tem ID aleatório impossível de asseverar.
 */
@Global()
@Module({
  imports: [EventEmitterModule.forRoot()],
  providers: [
    PrismaService,
    PrismaTransactionContext,
    { provide: TRANSACTION_MANAGER, useClass: PrismaTransactionManager },
    { provide: CLOCK, useValue: { now: () => new Date() } },
    { provide: ID_GENERATOR, useValue: { generate: () => randomUUID() } },
    {
      provide: DOMAIN_EVENT_PUBLISHER,
      useFactory: (emitter: EventEmitter2) => new InProcessDomainEventPublisher(emitter),
      inject: [EventEmitter2],
    },
  ],
  exports: [
    PrismaService,
    PrismaTransactionContext,
    TRANSACTION_MANAGER,
    CLOCK,
    ID_GENERATOR,
    DOMAIN_EVENT_PUBLISHER,
  ],
})
export class SharedInfrastructureModule {}
