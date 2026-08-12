// src/modules/billing/domain/value-objects/invoice-status.vo.ts
// TEMPLATE: Value Object de estado enumerado + máquina de transição
// CAMADA: domain

import { ValueObject } from '../../../../shared/domain/value-object.base';
import { InvalidInvoiceStatusError } from '../errors/invoice.errors';

/**
 * POR QUE isto existe em vez de um `enum` do Prisma:
 * o conector `sqlserver` do Prisma NÃO suporta `enum` no schema (SQL Server
 * não tem tipo ENUM nativo). A coluna vira `NVARCHAR`. Sem este VO, qualquer
 * string entra no banco. Aqui a validação e as TRANSIÇÕES LEGAIS ficam
 * centralizadas — e as transições são regra de negócio, então moram no domínio.
 */
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'SETTLED', 'CANCELLED'] as const;
export type InvoiceStatusValue = (typeof INVOICE_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<InvoiceStatusValue, readonly InvoiceStatusValue[]> = {
  DRAFT: ['ISSUED', 'CANCELLED'],
  ISSUED: ['SETTLED', 'CANCELLED'],
  SETTLED: [],
  CANCELLED: [],
};

interface InvoiceStatusProps {
  value: InvoiceStatusValue;
}

export class InvoiceStatus extends ValueObject<InvoiceStatusProps> {
  public static create(value: string): InvoiceStatus {
    return new InvoiceStatus({ value: value as InvoiceStatusValue });
  }

  public static draft(): InvoiceStatus {
    return InvoiceStatus.create('DRAFT');
  }

  protected validate(props: InvoiceStatusProps): void {
    if (!INVOICE_STATUSES.includes(props.value)) {
      throw new InvalidInvoiceStatusError(props.value);
    }
  }

  public get value(): InvoiceStatusValue {
    return this.props.value;
  }

  public canTransitionTo(next: InvoiceStatus): boolean {
    return ALLOWED_TRANSITIONS[this.value].includes(next.value);
  }

  public is(value: InvoiceStatusValue): boolean {
    return this.value === value;
  }
}
