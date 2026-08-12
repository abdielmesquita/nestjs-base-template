// src/modules/billing/domain/services/late-fee-calculator.service.ts
// TEMPLATE: Domain Service
// CAMADA: domain

import { Invoice } from '../entities/invoice.aggregate';
import { Money } from '../value-objects/money.vo';

/**
 * QUANDO criar um Domain Service — e só nestes casos:
 *  a) a regra envolve MAIS DE UM agregado, e colocá-la em qualquer um deles
 *     obrigaria esse agregado a conhecer o outro; ou
 *  b) a regra é um cálculo puro que não pertence naturalmente ao estado de
 *     nenhum agregado.
 *
 * QUANDO NÃO criar: se a regra usa só o estado de UM agregado, ela é método
 * do agregado. Domain Service usado como "camada de regras" genérica é o
 * caminho mais rápido de volta ao modelo anêmico.
 *
 * É classe SEM estado, SEM I/O, SEM injeção do Nest. Recebe tudo por
 * parâmetro. Se precisar de repositório, é caso de uso, não domain service.
 */
export class LateFeeCalculator {
  private static readonly DAILY_RATE_BASIS_POINTS = 33; // 0,33% ao dia

  public calculate(invoice: Invoice, referenceDate: Date, gracePeriodDays: number): Money {
    if (!invoice.status.is('ISSUED') || invoice.issuedAt === null) {
      return Money.zero(invoice.total.currency);
    }

    const dueDate = new Date(invoice.issuedAt);
    dueDate.setDate(dueDate.getDate() + gracePeriodDays);

    const msLate = referenceDate.getTime() - dueDate.getTime();
    if (msLate <= 0) return Money.zero(invoice.total.currency);

    const daysLate = Math.floor(msLate / 86_400_000);
    const feeInCents = Math.round(
      (invoice.total.amountInCents * LateFeeCalculator.DAILY_RATE_BASIS_POINTS * daysLate) / 10_000,
    );

    return Money.fromCents(feeInCents, invoice.total.currency);
  }
}
