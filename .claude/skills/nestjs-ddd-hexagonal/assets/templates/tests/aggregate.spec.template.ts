// src/modules/billing/domain/entities/invoice.aggregate.spec.ts
// TEMPLATE: Teste de domínio
// Sem mock, sem container do Nest, sem banco. Roda em milissegundos.

import { Invoice } from './invoice.aggregate';
import { InvoiceLine } from './invoice-line.entity';
import { Money } from '../value-objects/money.vo';
import {
  InvoiceNotSettleableError,
  SettlementAmountMismatchError,
} from '../errors/invoice.errors';
import { InvoiceSettledEvent } from '../events/invoice.events';

/**
 * O teste de domínio é a razão de existir do modelo rico. Se para testar uma
 * regra de negócio você precisa de mock, a regra não está no domínio.
 *
 * Datas e IDs são FIXOS: o domínio não chama `new Date()` nem gera ID sozinho
 * (recebe do caso de uso via portas Clock/IdGenerator). Por isso não há
 * fake timer aqui.
 */
describe('Invoice (agregado)', () => {
  const AT = new Date('2026-01-15T10:00:00.000Z');

  const buildIssuedInvoice = (): Invoice => {
    const invoice = Invoice.create('inv-1', {
      number: 'NF-001',
      customerId: 'cus-1',
      currency: 'BRL',
      createdAt: AT,
    });
    invoice.addLine(
      InvoiceLine.create('line-1', {
        description: 'Consultoria',
        quantity: 2,
        unitPrice: Money.fromCents(50_000, 'BRL'),
      }),
    );
    invoice.issue(AT);
    invoice.pullDomainEvents(); // drena o evento de emissão
    return invoice;
  };

  it('deriva o total a partir das linhas', () => {
    const invoice = buildIssuedInvoice();
    expect(invoice.total.amountInCents).toBe(100_000);
  });

  it('liquida quando o valor bate com o total', () => {
    const invoice = buildIssuedInvoice();
    invoice.settle(Money.fromCents(100_000, 'BRL'), AT);

    expect(invoice.status.value).toBe('SETTLED');
    expect(invoice.settledAt).toEqual(AT);
  });

  it('emite InvoiceSettledEvent ao liquidar', () => {
    const invoice = buildIssuedInvoice();
    invoice.settle(Money.fromCents(100_000, 'BRL'), AT);

    const events = invoice.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InvoiceSettledEvent);
    expect(events[0].payload).toMatchObject({ invoiceId: 'inv-1', amountInCents: 100_000 });
  });

  it('drena os eventos apenas uma vez', () => {
    const invoice = buildIssuedInvoice();
    invoice.settle(Money.fromCents(100_000, 'BRL'), AT);

    expect(invoice.pullDomainEvents()).toHaveLength(1);
    expect(invoice.pullDomainEvents()).toHaveLength(0);
  });

  it('recusa liquidação com valor divergente', () => {
    const invoice = buildIssuedInvoice();
    expect(() => invoice.settle(Money.fromCents(99_999, 'BRL'), AT)).toThrow(
      SettlementAmountMismatchError,
    );
    // Estado permanece íntegro após a rejeição.
    expect(invoice.status.value).toBe('ISSUED');
  });

  it('recusa liquidar fatura já liquidada', () => {
    const invoice = buildIssuedInvoice();
    invoice.settle(Money.fromCents(100_000, 'BRL'), AT);

    expect(() => invoice.settle(Money.fromCents(100_000, 'BRL'), AT)).toThrow(
      InvoiceNotSettleableError,
    );
  });

  it('não reemite eventos ao ser reidratado do banco', () => {
    const source = buildIssuedInvoice();
    const restored = Invoice.restore(source.id, {
      number: source.number,
      customerId: source.customerId,
      currency: 'BRL',
      status: source.status,
      lines: [...source.lines],
      issuedAt: source.issuedAt,
      settledAt: source.settledAt,
      createdAt: source.createdAt,
    });

    expect(restored.domainEvents).toHaveLength(0);
  });
});
