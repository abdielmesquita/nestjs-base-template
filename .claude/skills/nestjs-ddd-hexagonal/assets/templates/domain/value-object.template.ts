// src/modules/billing/domain/value-objects/money.vo.ts
// TEMPLATE: Value Object
// CAMADA: domain — ZERO imports de framework, ZERO Prisma, ZERO class-validator.

import { ValueObject } from '../../../../shared/domain/value-object.base';
import { CurrencyMismatchError, InvalidMoneyError } from '../errors/invoice.errors';

interface MoneyProps {
  /** Valor em MENOR unidade monetária (centavos). Inteiro, sempre. */
  amountInCents: number;
  /** ISO 4217. */
  currency: string;
}

/**
 * POR QUE centavos inteiros e não `number` decimal ou `Prisma.Decimal`:
 *  1. Ponto flutuante quebra soma de dinheiro (0.1 + 0.2 !== 0.3).
 *  2. `Prisma.Decimal` é tipo de INFRAESTRUTURA. Se ele entrar no domínio,
 *     o domínio passa a depender do ORM — exatamente o que a hexagonal proíbe.
 *  3. Inteiro serializa e compara sem ambiguidade.
 * A conversão para DECIMAL(19,4) do SQL Server acontece no mapper, não aqui.
 */
export class Money extends ValueObject<MoneyProps> {
  private static readonly SUPPORTED_CURRENCIES = ['BRL', 'USD', 'EUR'];

  // Construtor protegido herdado: criação só pelas factories abaixo.
  public static fromCents(amountInCents: number, currency: string): Money {
    return new Money({ amountInCents, currency: currency.toUpperCase().trim() });
  }

  public static zero(currency: string): Money {
    return Money.fromCents(0, currency);
  }

  protected validate(props: MoneyProps): void {
    if (!Number.isInteger(props.amountInCents)) {
      throw new InvalidMoneyError('Valor monetário deve ser inteiro em centavos.', {
        amountInCents: props.amountInCents,
      });
    }
    if (props.amountInCents < 0) {
      throw new InvalidMoneyError('Valor monetário não pode ser negativo.', {
        amountInCents: props.amountInCents,
      });
    }
    if (!Money.SUPPORTED_CURRENCIES.includes(props.currency)) {
      throw new InvalidMoneyError('Moeda não suportada.', { currency: props.currency });
    }
  }

  public get amountInCents(): number {
    return this.props.amountInCents;
  }

  public get currency(): string {
    return this.props.currency;
  }

  // Operações retornam NOVA instância — VO é imutável.
  public add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.amountInCents + other.amountInCents, this.currency);
  }

  public subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.amountInCents - other.amountInCents, this.currency);
  }

  public isGreaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.amountInCents > other.amountInCents;
  }

  public isZero(): boolean {
    return this.amountInCents === 0;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new CurrencyMismatchError(this.currency, other.currency);
    }
  }
}
