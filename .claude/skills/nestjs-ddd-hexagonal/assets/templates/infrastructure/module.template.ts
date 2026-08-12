// src/modules/billing/billing.module.ts
// TEMPLATE: Módulo do bounded context — a "caixa de fiação"
// CAMADA: infrastructure

import { Module } from '@nestjs/common';
import { SharedInfrastructureModule } from '../../shared/infrastructure/shared-infrastructure.module';
import {
  CLOCK,
  Clock,
  DOMAIN_EVENT_PUBLISHER,
  DomainEventPublisher,
  ID_GENERATOR,
  IdGenerator,
  TRANSACTION_MANAGER,
  TransactionManager,
} from '../../shared/application/ports';

import { INVOICE_REPOSITORY, InvoiceRepository } from './domain/ports/invoice.repository';
import { INVOICE_QUERY } from './application/ports/invoice-query.port';
import { SettleInvoiceUseCase } from './application/use-cases/settle-invoice/settle-invoice.use-case';
import { IssueInvoiceUseCase } from './application/use-cases/issue-invoice/issue-invoice.use-case';
import { PrismaInvoiceRepository } from './infrastructure/persistence/prisma/repositories/invoice.repository';
import { PrismaInvoiceQuery } from './infrastructure/persistence/prisma/queries/invoice.query';
import { InvoiceController } from './infrastructure/http/controllers/invoice.controller';

/**
 * ESTE MÓDULO É O ÚNICO LUGAR ONDE AS CAMADAS SE ENCONTRAM.
 *
 * Duas coisas acontecem aqui:
 *
 * 1. LIGAÇÃO PORTA -> ADAPTER, via token.
 *    Interface TypeScript não existe em runtime; o Symbol é o handle. Trocar
 *    Prisma por outro ORM é trocar `useClass` — nada mais no projeto muda.
 *
 * 2. INSTANCIAÇÃO DOS CASOS DE USO com `useFactory`.
 *    Como a camada de aplicação não usa `@Injectable()`, o Nest não sabe
 *    construí-la sozinho. O custo é este bloco explícito por caso de uso.
 *    O ganho: `application/` não importa NADA de `@nestjs/*`, o teste
 *    unitário é `new SettleInvoiceUseCase(fake, fake, fake, fake)` sem
 *    `Test.createTestingModule`, e o caso de uso pode ser reusado por um
 *    worker de fila que nem inicializa o Nest HTTP.
 *
 *    Se a equipe preferir aceitar `@Injectable()` na aplicação, este bloco
 *    vira uma linha por caso de uso — mas a regra de dependência afrouxa.
 *    Decisão D-04 em references/01-architecture.md.
 */
@Module({
  imports: [SharedInfrastructureModule],
  controllers: [InvoiceController],
  providers: [
    // ── Portas -> Adapters ────────────────────────────────────────────────
    { provide: INVOICE_REPOSITORY, useClass: PrismaInvoiceRepository },
    { provide: INVOICE_QUERY, useClass: PrismaInvoiceQuery },

    // ── Casos de uso ──────────────────────────────────────────────────────
    {
      provide: SettleInvoiceUseCase,
      useFactory: (
        invoices: InvoiceRepository,
        transaction: TransactionManager,
        events: DomainEventPublisher,
        clock: Clock,
      ) => new SettleInvoiceUseCase(invoices, transaction, events, clock),
      inject: [INVOICE_REPOSITORY, TRANSACTION_MANAGER, DOMAIN_EVENT_PUBLISHER, CLOCK],
    },
    {
      provide: IssueInvoiceUseCase,
      useFactory: (
        invoices: InvoiceRepository,
        transaction: TransactionManager,
        events: DomainEventPublisher,
        clock: Clock,
        ids: IdGenerator,
      ) => new IssueInvoiceUseCase(invoices, transaction, events, clock, ids),
      inject: [
        INVOICE_REPOSITORY,
        TRANSACTION_MANAGER,
        DOMAIN_EVENT_PUBLISHER,
        CLOCK,
        ID_GENERATOR,
      ],
    },
  ],
  // Exporte APENAS casos de uso. Nunca exporte repositório para outro
  // contexto — isso fura a fronteira do bounded context e cria acoplamento
  // que nenhuma refatoração desfaz depois.
  exports: [SettleInvoiceUseCase],
})
export class BillingModule {}
