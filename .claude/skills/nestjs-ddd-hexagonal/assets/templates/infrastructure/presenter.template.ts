// src/modules/billing/infrastructure/http/presenters/invoice.presenter.ts
// TEMPLATE: Presenter
// CAMADA: infrastructure

import { SettleInvoiceOutput } from '../../../application/use-cases/settle-invoice/settle-invoice.output';

/**
 * Última tradução: Output da aplicação -> corpo da resposta HTTP.
 *
 * POR QUE não devolver o Output direto: o Output é contrato INTERNO da
 * aplicação; o JSON da resposta é contrato PÚBLICO e versionado. Sem o
 * presenter, renomear um campo interno quebra clientes externos.
 *
 * É aqui que valor monetário vira formato de apresentação. O domínio nunca
 * lida com string formatada.
 */
export class InvoicePresenter {
  public static settled(output: SettleInvoiceOutput) {
    return {
      id: output.invoiceId,
      number: output.number,
      status: output.status,
      amount: {
        cents: output.totalInCents,
        currency: output.currency,
        formatted: new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: output.currency,
        }).format(output.totalInCents / 100),
      },
      settledAt: output.settledAt,
    };
  }
}
