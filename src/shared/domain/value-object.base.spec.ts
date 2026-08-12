// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { ValueObject } from './value-object.base';

interface MoneyProps {
  amount: number;
  currency: string;
}

class Money extends ValueObject<MoneyProps> {
  static create(props: MoneyProps): Money {
    return new Money(props);
  }

  /** Test-only window onto the protected props. */
  get frozenProps(): Readonly<MoneyProps> {
    return this.props;
  }

  protected validate(props: MoneyProps): void {
    if (props.amount < 0) {
      throw new Error('amount must not be negative');
    }
  }
}

/** Same shape, different class. */
class Quantity extends ValueObject<MoneyProps> {
  static create(props: MoneyProps): Quantity {
    return new Quantity(props);
  }

  protected validate(): void {}
}

describe('ValueObject', () => {
  describe('construction', () => {
    it('runs validate before the object exists', () => {
      expect(() => Money.create({ amount: -1, currency: 'BRL' })).toThrow(
        'amount must not be negative',
      );
    });

    it('freezes props, so an instance cannot drift after validation', () => {
      const money = Money.create({ amount: 10, currency: 'BRL' });

      expect(Object.isFrozen(money.frozenProps)).toBe(true);
    });

    it('copies props, so mutating the caller-owned object cannot reach inside', () => {
      const props = { amount: 10, currency: 'BRL' };
      const money = Money.create(props);

      props.amount = 999;

      expect(money.frozenProps.amount).toBe(10);
    });
  });

  describe('equality', () => {
    it('is structural, not by reference', () => {
      const a = Money.create({ amount: 10, currency: 'BRL' });
      const b = Money.create({ amount: 10, currency: 'BRL' });

      expect(a).not.toBe(b);
      expect(a.equals(b)).toBe(true);
    });

    it('does not depend on the order the props were written', () => {
      // This is what serialize()'s key sorting buys; a plain JSON.stringify
      // would report these two as different.
      const a = Money.create({ amount: 10, currency: 'BRL' });
      const b = Money.create({ currency: 'BRL', amount: 10 });

      expect(a.equals(b)).toBe(true);
    });

    it('is false when any value differs', () => {
      const a = Money.create({ amount: 10, currency: 'BRL' });

      expect(a.equals(Money.create({ amount: 11, currency: 'BRL' }))).toBe(
        false,
      );
      expect(a.equals(Money.create({ amount: 10, currency: 'USD' }))).toBe(
        false,
      );
    });

    it('is false across classes with identical props', () => {
      const money = Money.create({ amount: 10, currency: 'BRL' });
      const quantity = Quantity.create({ amount: 10, currency: 'BRL' });

      expect(money.equals(quantity as unknown as Money)).toBe(false);
    });

    it.each([[null], [undefined]])('is false against %p', (other) => {
      expect(Money.create({ amount: 10, currency: 'BRL' }).equals(other)).toBe(
        false,
      );
    });

    it('is false against a missing argument', () => {
      expect(Money.create({ amount: 10, currency: 'BRL' }).equals()).toBe(
        false,
      );
    });
  });
});
