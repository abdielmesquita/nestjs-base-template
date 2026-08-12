// src/modules/billing/infrastructure/persistence/prisma/queries/invoice.query.ts
// TEMPLATE: Adapter de LEITURA
// CAMADA: infrastructure

import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../../generated/prisma';
import { PrismaService } from '../../../../../../shared/infrastructure/persistence/prisma/prisma.service';
import {
  InvoiceListFilter,
  InvoiceListItem,
  InvoiceQuery,
  PaginatedResult,
} from '../../../../application/ports/invoice-query.port';

/**
 * Aqui é permitido usar o Prisma "cru": `select`, `orderBy`, `skip`/`take`.
 * Nenhum agregado é instanciado, nenhum mapper de domínio é chamado.
 * A saída é o DTO plano declarado na porta.
 *
 * Injeta PrismaService direto (não o contexto transacional): leitura de
 * relatório não deve participar da transação de escrita.
 */
@Injectable()
export class PrismaInvoiceQuery implements InvoiceQuery {
  constructor(private readonly prisma: PrismaService) {}

  public async list(filter: InvoiceListFilter): Promise<PaginatedResult<InvoiceListItem>> {
    const where: Prisma.InvoiceWhereInput = {
      ...(filter.customerId ? { customerId: filter.customerId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.issuedFrom || filter.issuedTo
        ? {
            issuedAt: {
              ...(filter.issuedFrom ? { gte: filter.issuedFrom } : {}),
              ...(filter.issuedTo ? { lte: filter.issuedTo } : {}),
            },
          }
        : {}),
    };

    // ATENÇÃO SQL SERVER: `mode: 'insensitive'` NÃO é suportado pelo conector.
    // A sensibilidade a maiúsculas depende do COLLATION da coluna
    // (o padrão *_CI_* já é case-insensitive). Ver 02-prisma-sqlserver.md.

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.invoice.findMany({
        where,
        select: {
          id: true,
          number: true,
          customerId: true,
          status: true,
          total: true,
          currency: true,
          issuedAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        number: row.number,
        customerId: row.customerId,
        status: row.status,
        totalInCents: row.total.mul(100).toDecimalPlaces(0).toNumber(),
        currency: row.currency,
        issuedAt: row.issuedAt?.toISOString() ?? null,
      })),
      total,
      page: filter.page,
      pageSize: filter.pageSize,
    };
  }

  public async findDetailById(id: string): Promise<InvoiceListItem | null> {
    const row = await this.prisma.invoice.findUnique({
      where: { id },
      select: {
        id: true,
        number: true,
        customerId: true,
        status: true,
        total: true,
        currency: true,
        issuedAt: true,
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      number: row.number,
      customerId: row.customerId,
      status: row.status,
      totalInCents: row.total.mul(100).toDecimalPlaces(0).toNumber(),
      currency: row.currency,
      issuedAt: row.issuedAt?.toISOString() ?? null,
    };
  }
}
