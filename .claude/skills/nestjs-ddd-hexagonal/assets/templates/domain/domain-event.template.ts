// src/modules/billing/domain/events/*.event.ts
// TEMPLATE: Eventos de domínio
// CAMADA: domain

import { DomainEvent } from '../../../../shared/domain/domain-event.base';

export class InvoiceIssuedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    private readonly number: string,
    private readonly totalInCents: number,
    private readonly currency: string,
    occurredAt?: Date,
  ) {
    super(aggregateId, occurredAt);
  }

  public get eventName(): string {
    return 'billing.invoice.issued';
  }

  // Somente primitivos: este payload pode virar JSON numa fila.
  public get payload(): Record<string, unknown> {
    return {
      invoiceId: this.aggregateId,
      number: this.number,
      totalInCents: this.totalInCents,
      currency: this.currency,
    };
  }
}

export class InvoiceSettledEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    private readonly settledAt: Date,
    private readonly amountInCents: number,
    private readonly currency: string,
    occurredAt?: Date,
  ) {
    super(aggregateId, occurredAt);
  }

  public get eventName(): string {
    return 'billing.invoice.settled';
  }

  public get payload(): Record<string, unknown> {
    return {
      invoiceId: this.aggregateId,
      settledAt: this.settledAt.toISOString(),
      amountInCents: this.amountInCents,
      currency: this.currency,
    };
  }
}
