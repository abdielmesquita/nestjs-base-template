// src/modules/billing/application/use-cases/settle-invoice/settle-invoice.use-case.ts
// TEMPLATE: Use Case
// CAMADA: application — ZERO @Injectable, ZERO Prisma, ZERO HTTP.

import {
  Clock,
  DomainEventPublisher,
  TransactionManager,
} from '../../../../../shared/application/ports';
import { InvoiceRepository } from '../../../domain/ports/invoice.repository';
import { InvoiceNotFoundError } from '../../../domain/errors/invoice.errors';
import { Money } from '../../../domain/value-objects/money.vo';
import { SettleInvoiceCommand } from './settle-invoice.command';
import { SettleInvoiceOutput } from './settle-invoice.output';

/**
 * ANATOMIA FIXA DE UM CASO DE USO — a ordem não é estética, é funcional:
 *
 *   1. abrir a fronteira transacional;
 *   2. CARREGAR agregado(s) pelas portas;
 *   3. traduzir primitivos do comando em Value Objects;
 *   4. DELEGAR a decisão ao agregado (o `if` de negócio mora lá, não aqui);
 *   5. PERSISTIR pela porta;
 *   6. DRENAR e publicar eventos — depois do save, dentro da transação;
 *   7. montar o Output.
 *
 * Se você escrever um `if` que consulta estado interno do agregado para
 * decidir se pode agir, a regra vazou do domínio. Mova para o agregado.
 *
 * SEM @Injectable() de propósito: a camada de aplicação não importa nada de
 * `@nestjs/*`. O wiring é feito com `useFactory` no módulo (infra). Ganho:
 * o teste unitário instancia com `new` e fakes, sem TestingModule.
 */
export class SettleInvoiceUseCase {
  constructor(
    private readonly invoices: InvoiceRepository,
    private readonly transaction: TransactionManager,
    private readonly events: DomainEventPublisher,
    private readonly clock: Clock,
  ) {}

  public async execute(command: SettleInvoiceCommand): Promise<SettleInvoiceOutput> {
    return this.transaction.runInTransaction(async () => {
      // 2. carregar
      const invoice = await this.invoices.findById(command.invoiceId);
      if (invoice === null) {
        // O repositório devolve null; a tradução em erro é decisão daqui.
        throw new InvoiceNotFoundError(command.invoiceId);
      }

      // 3. primitivos -> Value Object (lança InvalidMoneyError se inválido)
      const amount = Money.fromCents(command.amountInCents, command.currency);

      // 4. delegar: toda a regra de transição está dentro de settle()
      invoice.settle(amount, this.clock.now());

      // 5. persistir o agregado inteiro
      await this.invoices.save(invoice);

      // 6. eventos só depois do save, ainda dentro da transação
      await this.events.publishAll(invoice.pullDomainEvents());

      // 7. output plano
      return SettleInvoiceOutput.fromAggregate(invoice);
    });
  }
}
