// src/modules/billing/infrastructure/persistence/prisma/repositories/invoice.repository.ts
// TEMPLATE: Adapter de repositório (implementa a porta de domínio)
// CAMADA: infrastructure

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../../generated/prisma';
import { PrismaTransactionContext } from '../../../../../../shared/infrastructure/persistence/prisma/prisma-transaction';
import { InvoiceRepository } from '../../../../domain/ports/invoice.repository';
import { Invoice } from '../../../../domain/entities/invoice.aggregate';
import { InvoiceNumberAlreadyUsedError } from '../../../../domain/errors/invoice.errors';
import { InvoicePrismaMapper } from '../mappers/invoice.mapper';

@Injectable()
export class PrismaInvoiceRepository implements InvoiceRepository {
  // Injeta o CONTEXTO, não o PrismaService: assim toda query usa
  // automaticamente o client transacional quando há transação aberta.
  constructor(private readonly context: PrismaTransactionContext) {}

  private get db() {
    return this.context.client;
  }

  public async findById(id: string): Promise<Invoice | null> {
    const row = await this.db.invoice.findUnique({
      where: { id },
      include: { lines: true },
    });
    return row ? InvoicePrismaMapper.toDomain(row) : null;
  }

  public async findByNumber(number: string): Promise<Invoice | null> {
    const row = await this.db.invoice.findUnique({
      where: { number },
      include: { lines: true },
    });
    return row ? InvoicePrismaMapper.toDomain(row) : null;
  }

  public async existsByNumber(number: string): Promise<boolean> {
    const count = await this.db.invoice.count({ where: { number } });
    return count > 0;
  }

  /**
   * SAVE DO AGREGADO INTEIRO.
   *
   * Estratégia para as filhas: apagar e reinserir. Parece grosseiro, mas é o
   * único jeito correto sem controle de "dirty tracking" — o domínio não
   * registra quais linhas mudaram, e não deve registrar (isso é preocupação
   * de persistência infiltrando o modelo).
   *
   * Pré-condições que tornam isso seguro:
   *  - roda dentro de transação (o caso de uso abriu);
   *  - `InvoiceLine.id` é gerado no domínio, então o ID sobrevive ao ciclo e
   *    referências externas não quebram;
   *  - o agregado é pequeno por design. Se um agregado tem centenas de filhas,
   *    a fronteira do agregado está errada, não a estratégia de save.
   *
   * `createMany` NÃO aceita `skipDuplicates` no conector sqlserver. Como
   * apagamos antes, não há duplicata para pular — mas não copie este
   * `createMany` para um cenário de upsert em lote esperando essa opção.
   */
  public async save(invoice: Invoice): Promise<void> {
    const root = InvoicePrismaMapper.toPersistence(invoice);
    const lines = InvoicePrismaMapper.linesToPersistence(invoice);

    try {
      await this.db.invoice.upsert({
        where: { id: invoice.id },
        create: root,
        update: {
          status: root.status,
          total: root.total,
          issuedAt: root.issuedAt,
          settledAt: root.settledAt,
        },
      });

      await this.db.invoiceLine.deleteMany({ where: { invoiceId: invoice.id } });
      if (lines.length > 0) {
        await this.db.invoiceLine.createMany({ data: lines });
      }
    } catch (error) {
      // TRADUÇÃO DE ERRO TÉCNICO -> ERRO DE DOMÍNIO.
      // Isto é responsabilidade do adapter. Deixar PrismaClientKnownRequestError
      // subir até o controller acopla a API ao ORM e vaza nome de constraint.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' // violação de unique
      ) {
        throw new InvoiceNumberAlreadyUsedError(invoice.number);
      }
      throw error;
    }
  }

  public async delete(id: string): Promise<void> {
    // SQL Server rejeita múltiplos caminhos de CASCADE. Se a FK de InvoiceLine
    // estiver com onDelete: NoAction (ver schema), apague as filhas primeiro.
    await this.db.invoiceLine.deleteMany({ where: { invoiceId: id } });
    await this.db.invoice.delete({ where: { id } });
  }
}
