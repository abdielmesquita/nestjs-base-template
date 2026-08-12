// src/modules/billing/infrastructure/persistence/prisma/mappers/invoice.mapper.ts
// TEMPLATE: Mapper de persistência
// CAMADA: infrastructure

import { Prisma } from '../../../../../../generated/prisma';
import { Invoice } from '../../../../domain/entities/invoice.aggregate';
import { InvoiceLine } from '../../../../domain/entities/invoice-line.entity';
import { InvoiceStatus } from '../../../../domain/value-objects/invoice-status.vo';
import { Money } from '../../../../domain/value-objects/money.vo';

/** Formato exato lido do banco, com as linhas incluídas. */
export type InvoiceRow = Prisma.InvoiceGetPayload<{ include: { lines: true } }>;

/**
 * O MAPPER É A ÚNICA FRONTEIRA entre o modelo de persistência e o de domínio.
 * Ele existe justamente porque as duas formas divergem:
 *
 *   banco                          domínio
 *   ─────────────────────────────  ──────────────────────────────────────
 *   status: NVARCHAR               InvoiceStatus (VO com transições)
 *   unitPrice: DECIMAL(19,4)       Money (inteiro em centavos)
 *   total: coluna (denormalizada)  getter derivado das linhas
 *   lines: array plano             InvoiceLine[] dentro do agregado
 *
 * `toDomain` chama `Invoice.restore` — nunca `Invoice.create` — para não
 * reemitir eventos a cada leitura. Ver aggregate-root.template.ts.
 */
export class InvoicePrismaMapper {
  /** DECIMAL(19,4) do SQL Server -> centavos inteiros. */
  private static decimalToCents(value: Prisma.Decimal): number {
    return value.mul(100).toDecimalPlaces(0).toNumber();
  }

  /** Centavos inteiros -> string, evitando qualquer passagem por float. */
  private static centsToDecimal(cents: number): Prisma.Decimal {
    return new Prisma.Decimal(cents).div(100);
  }

  public static toDomain(row: InvoiceRow): Invoice {
    const lines = row.lines.map((line) =>
      InvoiceLine.restore(line.id, {
        description: line.description,
        quantity: line.quantity,
        unitPrice: Money.fromCents(
          InvoicePrismaMapper.decimalToCents(line.unitPrice),
          row.currency,
        ),
      }),
    );

    return Invoice.restore(row.id, {
      number: row.number,
      customerId: row.customerId,
      currency: row.currency,
      status: InvoiceStatus.create(row.status),
      lines,
      issuedAt: row.issuedAt,
      settledAt: row.settledAt,
      createdAt: row.createdAt,
    });
  }

  /** Colunas da raiz. As linhas são tratadas à parte no repositório. */
  public static toPersistence(invoice: Invoice) {
    return {
      id: invoice.id,
      number: invoice.number,
      customerId: invoice.customerId,
      currency: invoice.total.currency,
      status: invoice.status.value,
      // Total é derivado no domínio, mas gravado para permitir consultas de
      // leitura sem JOIN. O domínio segue sendo a fonte da verdade.
      total: InvoicePrismaMapper.centsToDecimal(invoice.total.amountInCents),
      issuedAt: invoice.issuedAt,
      settledAt: invoice.settledAt,
      createdAt: invoice.createdAt,
    };
  }

  public static linesToPersistence(invoice: Invoice) {
    return invoice.lines.map((line) => ({
      id: line.id,
      invoiceId: invoice.id,
      description: line.description,
      quantity: line.quantity,
      unitPrice: InvoicePrismaMapper.centsToDecimal(line.unitPrice.amountInCents),
    }));
  }
}
