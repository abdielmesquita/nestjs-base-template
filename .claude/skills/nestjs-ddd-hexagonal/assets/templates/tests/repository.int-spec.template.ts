// test/integration/invoice.repository.int-spec.ts
// TEMPLATE: Teste de integração do repositório
// Roda contra SQL Server REAL. Nunca contra SQLite: dialeto, collation,
// tipo DECIMAL e comportamento de transação diferem — um teste verde no
// SQLite não diz nada sobre produção.

import { Invoice } from '../../src/modules/billing/domain/entities/invoice.aggregate';
import { InvoiceLine } from '../../src/modules/billing/domain/entities/invoice-line.entity';
import { Money } from '../../src/modules/billing/domain/value-objects/money.vo';
import { PrismaService } from '../../src/shared/infrastructure/persistence/prisma/prisma.service';
import { PrismaTransactionContext } from '../../src/shared/infrastructure/persistence/prisma/prisma-transaction';
import { PrismaInvoiceRepository } from '../../src/modules/billing/infrastructure/persistence/prisma/repositories/invoice.repository';

/**
 * O QUE ESTE TESTE PRECISA PROVAR — e nada além:
 *  1. round-trip fiel: o que foi salvo volta idêntico pelo mapper
 *     (é aqui que erro de conversão DECIMAL <-> centavos aparece);
 *  2. reconciliação das entidades filhas no `save`;
 *  3. tradução de erro de constraint em DomainError.
 *
 * Regra de negócio NÃO se testa aqui — já foi coberta no teste de domínio,
 * que roda mil vezes mais rápido.
 */
describe('PrismaInvoiceRepository (integração)', () => {
  let prisma: PrismaService;
  let repository: PrismaInvoiceRepository;

  const AT = new Date('2026-03-01T09:00:00.000Z');

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.onModuleInit();
    repository = new PrismaInvoiceRepository(new PrismaTransactionContext(prisma));
  });

  afterAll(async () => {
    await prisma.onModuleDestroy();
  });

  beforeEach(async () => {
    // Ordem inversa da dependência: FK está como NoAction.
    await prisma.invoiceLine.deleteMany();
    await prisma.invoice.deleteMany();
  });

  const buildInvoice = (id: string, number: string): Invoice => {
    const invoice = Invoice.create(id, {
      number,
      customerId: '3f1a0000-0000-4000-8000-000000000001',
      currency: 'BRL',
      createdAt: AT,
    });
    invoice.addLine(
      InvoiceLine.create('9a1a0000-0000-4000-8000-000000000001', {
        description: 'Item A',
        quantity: 3,
        unitPrice: Money.fromCents(1_999, 'BRL'), // 19,99 — testa arredondamento
      }),
    );
    return invoice;
  };

  it('faz round-trip preservando o valor exato em centavos', async () => {
    const invoice = buildInvoice('7c1a0000-0000-4000-8000-000000000001', 'NF-100');
    await repository.save(invoice);

    const loaded = await repository.findById(invoice.id);

    expect(loaded).not.toBeNull();
    expect(loaded!.total.amountInCents).toBe(5_997); // 3 x 1999, sem drift
    expect(loaded!.lines).toHaveLength(1);
    expect(loaded!.lines[0].unitPrice.amountInCents).toBe(1_999);
  });

  it('reconcilia as linhas ao salvar novamente', async () => {
    const invoice = buildInvoice('7c1a0000-0000-4000-8000-000000000002', 'NF-101');
    await repository.save(invoice);

    invoice.addLine(
      InvoiceLine.create('9a1a0000-0000-4000-8000-000000000002', {
        description: 'Item B',
        quantity: 1,
        unitPrice: Money.fromCents(500, 'BRL'),
      }),
    );
    await repository.save(invoice);

    const loaded = await repository.findById(invoice.id);
    expect(loaded!.lines).toHaveLength(2);
    expect(await prisma.invoiceLine.count({ where: { invoiceId: invoice.id } })).toBe(2);
  });

  it('traduz violação de unique em erro de domínio', async () => {
    await repository.save(buildInvoice('7c1a0000-0000-4000-8000-000000000003', 'NF-102'));

    await expect(
      repository.save(buildInvoice('7c1a0000-0000-4000-8000-000000000004', 'NF-102')),
    ).rejects.toMatchObject({ code: 'BILLING.INVOICE_NUMBER_ALREADY_USED' });
  });
});
