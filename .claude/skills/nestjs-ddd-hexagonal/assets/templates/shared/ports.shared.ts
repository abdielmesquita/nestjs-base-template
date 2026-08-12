// src/shared/application/ports/*.ts
// CAMADA: application (shared kernel) — ZERO imports de framework.
// Em produção, separe um arquivo por porta. Agrupado aqui só para o template.

import { DomainEvent } from '../../domain/domain-event.base';

/**
 * Fronteira transacional explícita, controlada pelo CASO DE USO.
 * O repositório não abre transação — quem sabe onde a unidade de trabalho
 * começa e termina é a aplicação.
 */
export interface TransactionManager {
  runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}
export const TRANSACTION_MANAGER = Symbol('TransactionManager');

/** Saída dos eventos drenados do agregado. Implementação decide: in-process, outbox, bus. */
export interface DomainEventPublisher {
  publishAll(events: readonly DomainEvent[]): Promise<void>;
}
export const DOMAIN_EVENT_PUBLISHER = Symbol('DomainEventPublisher');

/** Tempo é dependência, não `new Date()` espalhado. Torna o domínio testável. */
export interface Clock {
  now(): Date;
}
export const CLOCK = Symbol('Clock');

/** Geração de identidade. Permite ID determinístico em teste. */
export interface IdGenerator {
  generate(): string;
}
export const ID_GENERATOR = Symbol('IdGenerator');
