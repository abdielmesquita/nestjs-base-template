// src/shared/domain/aggregate-root.base.ts
// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { DomainEvent } from './domain-event.base';
import { Entity } from './entity.base';

/**
 * Aggregate Root: única porta de entrada para o agregado e única fronteira
 * transacional. Regra prática: UMA transação = UM agregado salvo.
 *
 * Eventos são ACUMULADOS aqui e drenados pelo caso de uso via
 * `pullDomainEvents()` DEPOIS do save — publicar antes do commit gera
 * evento de algo que pode nunca ter acontecido.
 */
export abstract class AggregateRoot<Props> extends Entity<Props> {
  private _domainEvents: DomainEvent[] = [];

  protected addEvent(event: DomainEvent): void {
    this._domainEvents.push(event);
  }

  /** Leitura sem consumo — útil em asserções de teste. */
  public get domainEvents(): readonly DomainEvent[] {
    return this._domainEvents;
  }

  /** Leitura COM consumo — chamada pelo caso de uso após persistir. */
  public pullDomainEvents(): DomainEvent[] {
    const events = this._domainEvents;
    this._domainEvents = [];
    return events;
  }
}
