// src/modules/billing/domain/entities/invoice.aggregate.ts
// TEMPLATE: Aggregate Root
// CAMADA: domain — ZERO imports de @nestjs, @prisma, class-validator.

import { AggregateRoot } from '../../../../shared/domain/aggregate-root.base';
import { InvoiceLine } from './invoice-line.entity';
import { Money } from '../value-objects/money.vo';
import { InvoiceStatus } from '../value-objects/invoice-status.vo';
import { InvoiceIssuedEvent, InvoiceSettledEvent } from '../events/invoice.events';
import {
  CurrencyMismatchError,
  InvoiceNotSettleableError,
  SettlementAmountMismatchError,
} from '../errors/invoice.errors';

interface InvoiceProps {
  number: string;
  customerId: string;
  currency: string;
  status: InvoiceStatus;
  lines: InvoiceLine[];
  issuedAt: Date | null;
  settledAt: Date | null;
  createdAt: Date;
}

export class Invoice extends AggregateRoot<InvoiceProps> {
  // ─────────────────────────────────────────────────────────────────────────
  // DUAS PORTAS DE ENTRADA — a distinção mais importante deste template.
  //
  // create()  = nascimento. Valida invariantes de criação e EMITE eventos.
  //             Chamado pelo caso de uso.
  // restore() = reidratação. Reconstrói um agregado que JÁ existe no banco.
  //             NÃO emite eventos e NÃO reaplica regras de transição —
  //             senão, todo `findById` republicaria eventos passados e um
  //             registro legado (válido quando gravado, inválido pela regra
  //             de hoje) tornaria a fatura impossível de carregar.
  //             Chamado EXCLUSIVAMENTE pelo mapper de persistência.
  //
  // `restore` é público por necessidade técnica (o mapper vive em infra).
  // Convenção deste template: nenhum caso de uso chama `restore`. Isso é
  // verificável por lint — ver references/01-architecture.md.
  // ─────────────────────────────────────────────────────────────────────────

  public static create(
    id: string,
    props: { number: string; customerId: string; currency: string; createdAt: Date },
  ): Invoice {
    return new Invoice(id, {
      number: props.number.trim().toUpperCase(),
      customerId: props.customerId,
      currency: props.currency.toUpperCase(),
      status: InvoiceStatus.draft(),
      lines: [],
      issuedAt: null,
      settledAt: null,
      createdAt: props.createdAt,
    });
  }

  public static restore(id: string, props: InvoiceProps): Invoice {
    return new Invoice(id, props);
  }

  // ── Consultas (sem efeito colateral) ─────────────────────────────────────

  public get number(): string {
    return this.props.number;
  }

  public get customerId(): string {
    return this.props.customerId;
  }

  public get status(): InvoiceStatus {
    return this.props.status;
  }

  public get issuedAt(): Date | null {
    return this.props.issuedAt;
  }

  public get settledAt(): Date | null {
    return this.props.settledAt;
  }

  public get createdAt(): Date {
    return this.props.createdAt;
  }

  /** Cópia defensiva: ninguém de fora empurra linha direto no array. */
  public get lines(): readonly InvoiceLine[] {
    return [...this.props.lines];
  }

  /** Total DERIVADO, nunca armazenado. Total persistido = fonte de divergência. */
  public get total(): Money {
    return this.props.lines.reduce(
      (acc, line) => acc.add(line.subtotal),
      Money.zero(this.props.currency),
    );
  }

  // ── Comandos (verbos de negócio) ─────────────────────────────────────────

  public addLine(line: InvoiceLine): void {
    if (!this.props.status.is('DRAFT')) {
      throw new InvoiceNotSettleableError(this.id, this.props.status.value);
    }
    if (line.unitPrice.currency !== this.props.currency) {
      throw new CurrencyMismatchError(this.props.currency, line.unitPrice.currency);
    }
    this.props.lines.push(line);
  }

  public issue(at: Date): void {
    const next = InvoiceStatus.create('ISSUED');
    if (!this.props.status.canTransitionTo(next)) {
      throw new InvoiceNotSettleableError(this.id, this.props.status.value);
    }
    if (this.total.isZero()) {
      throw new InvoiceNotSettleableError(this.id, 'EMPTY');
    }
    this.props.status = next;
    this.props.issuedAt = at;

    this.addEvent(
      new InvoiceIssuedEvent(this.id, this.number, this.total.amountInCents, this.props.currency, at),
    );
  }

  public settle(amount: Money, at: Date): void {
    const next = InvoiceStatus.create('SETTLED');
    if (!this.props.status.canTransitionTo(next)) {
      throw new InvoiceNotSettleableError(this.id, this.props.status.value);
    }
    if (!amount.equals(this.total)) {
      throw new SettlementAmountMismatchError(this.total.amountInCents, amount.amountInCents);
    }
    this.props.status = next;
    this.props.settledAt = at;

    this.addEvent(
      new InvoiceSettledEvent(this.id, at, amount.amountInCents, this.props.currency, at),
    );
  }

  public cancel(): void {
    const next = InvoiceStatus.create('CANCELLED');
    if (!this.props.status.canTransitionTo(next)) {
      throw new InvoiceNotSettleableError(this.id, this.props.status.value);
    }
    this.props.status = next;
  }
}
