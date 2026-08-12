// src/modules/billing/application/use-cases/settle-invoice/settle-invoice.use-case.spec.ts
// TEMPLATE: Teste de caso de uso

import { SettleInvoiceUseCase } from './settle-invoice.use-case';
import { SettleInvoiceCommand } from './settle-invoice.command';
import { Invoice } from '../../../domain/entities/invoice.aggregate';
import { InvoiceLine } from '../../../domain/entities/invoice-line.entity';
import { Money } from '../../../domain/value-objects/money.vo';
import { InvoiceNotFoundError } from '../../../domain/errors/invoice.errors';
import { InvoiceSettledEvent } from '../../../domain/events/invoice.events';
import {
  CollectingEventPublisher,
  FixedClock,
  InMemoryInvoiceRepository,
  NoopTransactionManager,
} from '../../../../../../test/fakes/in-memory-invoice.repository';

/**
 * Nenhum `Test.createTestingModule`, nenhum decorator, nenhum banco.
 * Isso só é possível porque a camada de aplicação não importa `@nestjs/*` —
 * ver Decisão D-04. Um caso de uso é uma classe comum; teste como tal.
 */
describe('SettleInvoiceUseCase', () => {
  const NOW = new Date('2026-02-01T12:00:00.000Z');

  const setup = () => {
    const invoices = new InMemoryInvoiceRepository();
    const events = new CollectingEventPublisher();
    const useCase = new SettleInvoiceUseCase(
      invoices,
      new NoopTransactionManager(),
      events,
      new FixedClock(NOW),
    );
    return { invoices, events, useCase };
  };

  const issuedInvoice = (): Invoice => {
    const invoice = Invoice.create('inv-1', {
      number: 'NF-001',
      customerId: 'cus-1',
      currency: 'BRL',
      createdAt: NOW,
    });
    invoice.addLine(
      InvoiceLine.create('line-1', {
        description: 'Serviço',
        quantity: 1,
        unitPrice: Money.fromCents(25_000, 'BRL'),
      }),
    );
    invoice.issue(NOW);
    invoice.pullDomainEvents();
    return invoice;
  };

  it('liquida a fatura e persiste o novo estado', async () => {
    const { invoices, useCase } = setup();
    invoices.seed(issuedInvoice());

    const output = await useCase.execute(
      new SettleInvoiceCommand('inv-1', 25_000, 'BRL', 'user-1'),
    );

    expect(output.status).toBe('SETTLED');
    expect(output.settledAt).toBe(NOW.toISOString());
    expect(invoices.items.get('inv-1')!.status.value).toBe('SETTLED');
  });

  it('publica os eventos drenados do agregado', async () => {
    const { invoices, events, useCase } = setup();
    invoices.seed(issuedInvoice());

    await useCase.execute(new SettleInvoiceCommand('inv-1', 25_000, 'BRL', 'user-1'));

    expect(events.published).toHaveLength(1);
    expect(events.published[0]).toBeInstanceOf(InvoiceSettledEvent);
  });

  it('não deixa eventos pendentes no agregado após publicar', async () => {
    const { invoices, useCase } = setup();
    invoices.seed(issuedInvoice());

    await useCase.execute(new SettleInvoiceCommand('inv-1', 25_000, 'BRL', 'user-1'));

    expect(invoices.items.get('inv-1')!.domainEvents).toHaveLength(0);
  });

  it('traduz agregado ausente em InvoiceNotFoundError', async () => {
    const { useCase } = setup();

    await expect(
      useCase.execute(new SettleInvoiceCommand('inexistente', 25_000, 'BRL', 'user-1')),
    ).rejects.toBeInstanceOf(InvoiceNotFoundError);
  });
});
