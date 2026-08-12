// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { AggregateRoot } from './aggregate-root.base';
import { DomainEvent } from './domain-event.base';

class OrderPlaced extends DomainEvent {
  constructor(aggregateId: string) {
    super(aggregateId);
  }

  get eventName(): string {
    return 'OrderPlaced';
  }

  get payload(): Record<string, unknown> {
    return { aggregateId: this.aggregateId };
  }
}

interface OrderProps {
  total: number;
}

class Order extends AggregateRoot<OrderProps> {
  static create(id: string): Order {
    return new Order(id, { total: 0 });
  }

  place(): void {
    this.addEvent(new OrderPlaced(this.id));
  }
}

describe('AggregateRoot', () => {
  it('starts with no events', () => {
    expect(Order.create('o-1').domainEvents).toHaveLength(0);
  });

  it('accumulates the events a business method raises', () => {
    const order = Order.create('o-1');

    order.place();
    order.place();

    expect(order.domainEvents).toHaveLength(2);
    expect(order.domainEvents[0].eventName).toBe('OrderPlaced');
  });

  it('reads without consuming through the getter', () => {
    const order = Order.create('o-1');
    order.place();

    expect(order.domainEvents).toHaveLength(1);
    expect(order.domainEvents).toHaveLength(1);
  });

  it('drains on pull, so a use case cannot publish the same event twice', () => {
    const order = Order.create('o-1');
    order.place();

    expect(order.pullDomainEvents()).toHaveLength(1);
    expect(order.pullDomainEvents()).toHaveLength(0);
    expect(order.domainEvents).toHaveLength(0);
  });

  it('hands out a detached array: later events do not appear in an earlier pull', () => {
    const order = Order.create('o-1');
    order.place();

    const pulled = order.pullDomainEvents();
    order.place();

    expect(pulled).toHaveLength(1);
    expect(order.domainEvents).toHaveLength(1);
  });

  it('is still an Entity: identity by id', () => {
    expect(Order.create('o-1').equals(Order.create('o-1'))).toBe(true);
    expect(Order.create('o-1').equals(Order.create('o-2'))).toBe(false);
  });
});
