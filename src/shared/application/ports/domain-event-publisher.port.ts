// CAMADA: application (shared kernel) — ZERO imports de framework.

import { DomainEvent } from '../../domain/domain-event.base';

/** Saída dos eventos drenados do agregado. Implementação decide: in-process, outbox, bus. */
export interface DomainEventPublisher {
  publishAll(events: readonly DomainEvent[]): Promise<void>;
}

export const DOMAIN_EVENT_PUBLISHER = Symbol('DomainEventPublisher');
