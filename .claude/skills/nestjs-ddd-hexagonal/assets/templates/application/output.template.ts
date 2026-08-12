// src/modules/billing/application/use-cases/settle-invoice/settle-invoice.output.ts
// TEMPLATE: Output do caso de uso
// CAMADA: application

import { Invoice } from '../../../domain/entities/invoice.aggregate';

/**
 * O caso de uso NÃO devolve o agregado. Motivos:
 *  1. devolver o agregado expõe métodos mutadores (`cancel()`, `settle()`)
 *     para o controller — a fronteira transacional já fechou;
 *  2. a serialização do agregado passaria a ser contrato de API, então
 *     qualquer refatoração do domínio quebraria clientes externos.
 *
 * Este objeto é PLANO e serializável. O `presenter` (infra) ainda pode
 * remodelá-lo para o formato final do HTTP.
 */
export class SettleInvoiceOutput {
  constructor(
    public readonly invoiceId: string,
    public readonly number: string,
    public readonly status: string,
    public readonly totalInCents: number,
    public readonly currency: string,
    public readonly settledAt: string,
  ) {}

  public static fromAggregate(invoice: Invoice): SettleInvoiceOutput {
    return new SettleInvoiceOutput(
      invoice.id,
      invoice.number,
      invoice.status.value,
      invoice.total.amountInCents,
      invoice.total.currency,
      invoice.settledAt!.toISOString(),
    );
  }
}
