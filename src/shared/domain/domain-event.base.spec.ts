// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { DomainEvent } from './domain-event.base';

class InvoiceSettled extends DomainEvent {
  constructor(
    aggregateId: string,
    private readonly cents: number,
    occurredAt?: Date,
  ) {
    super(aggregateId, occurredAt);
  }

  get eventName(): string {
    return 'InvoiceSettled';
  }

  get payload(): Record<string, unknown> {
    return { invoiceId: this.aggregateId, cents: this.cents };
  }
}

describe('DomainEvent', () => {
  it('exposes the aggregate it belongs to', () => {
    expect(new InvoiceSettled('inv-1', 500).aggregateId).toBe('inv-1');
  });

  it('stamps occurredAt with the current time by default', () => {
    const before = Date.now();
    const event = new InvoiceSettled('inv-1', 500);
    const after = Date.now();

    expect(event.occurredAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(event.occurredAt.getTime()).toBeLessThanOrEqual(after);
  });

  it('accepts an explicit occurredAt, so a replay keeps the original instant', () => {
    const past = new Date('2020-01-01T00:00:00.000Z');

    expect(new InvoiceSettled('inv-1', 500, past).occurredAt).toEqual(past);
  });

  it('carries a serialisable payload and a routing name', () => {
    const event = new InvoiceSettled('inv-1', 500);

    expect(event.eventName).toBe('InvoiceSettled');
    expect(event.payload).toEqual({ invoiceId: 'inv-1', cents: 500 });
    // It has to survive a queue or an outbox row.
    expect(JSON.parse(JSON.stringify(event.payload))).toEqual(event.payload);
  });
});
