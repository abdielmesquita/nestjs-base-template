// src/modules/billing/domain/errors/*.error.ts
// TEMPLATE: Erros de domínio
// CAMADA: domain — ZERO HttpException, ZERO status code.
// Em produção: um arquivo por erro. Agrupado aqui para ver o padrão inteiro.

import { DomainError, DomainErrorKind } from '../../../../shared/domain/errors/domain-error.base';

/** Dado malformado — o objeto sequer pode existir. */
export class InvalidMoneyError extends DomainError {
  public readonly kind = DomainErrorKind.INVARIANT_VIOLATION;
  public readonly code = 'BILLING.INVALID_MONEY';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, details);
  }
}

/** Moeda divergente entre operandos. É violação estrutural, não de fluxo. */
export class CurrencyMismatchError extends DomainError {
  public readonly kind = DomainErrorKind.INVARIANT_VIOLATION;
  public readonly code = 'BILLING.CURRENCY_MISMATCH';

  constructor(left: string, right: string) {
    super(`Operação entre moedas diferentes: ${left} e ${right}.`, { left, right });
  }
}

/** Linha de fatura malformada (quantidade, descrição). */
export class InvalidInvoiceLineError extends DomainError {
  public readonly kind = DomainErrorKind.INVARIANT_VIOLATION;
  public readonly code = 'BILLING.INVALID_INVOICE_LINE';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, details);
  }
}

export class InvalidInvoiceStatusError extends DomainError {
  public readonly kind = DomainErrorKind.INVARIANT_VIOLATION;
  public readonly code = 'BILLING.INVALID_INVOICE_STATUS';

  constructor(received: string) {
    super(`Status de fatura inválido: "${received}".`, { received });
  }
}

/** Agregado não existe. Lançado pelo CASO DE USO, não pelo repositório. */
export class InvoiceNotFoundError extends DomainError {
  public readonly kind = DomainErrorKind.NOT_FOUND;
  public readonly code = 'BILLING.INVOICE_NOT_FOUND';

  constructor(invoiceId: string) {
    super(`Fatura ${invoiceId} não encontrada.`, { invoiceId });
  }
}

/** O objeto é válido, mas o ESTADO ATUAL proíbe a operação. */
export class InvoiceNotSettleableError extends DomainError {
  public readonly kind = DomainErrorKind.PRECONDITION_FAILED;
  public readonly code = 'BILLING.INVOICE_NOT_SETTLEABLE';

  constructor(invoiceId: string, currentStatus: string) {
    super(`Fatura ${invoiceId} não pode ser liquidada no status ${currentStatus}.`, {
      invoiceId,
      currentStatus,
    });
  }
}

export class InvoiceNumberAlreadyUsedError extends DomainError {
  public readonly kind = DomainErrorKind.CONFLICT;
  public readonly code = 'BILLING.INVOICE_NUMBER_ALREADY_USED';

  constructor(number: string) {
    super(`Já existe fatura com o número ${number}.`, { number });
  }
}

export class SettlementAmountMismatchError extends DomainError {
  public readonly kind = DomainErrorKind.PRECONDITION_FAILED;
  public readonly code = 'BILLING.SETTLEMENT_AMOUNT_MISMATCH';

  constructor(expectedInCents: number, receivedInCents: number) {
    super('Valor de liquidação diferente do total da fatura.', {
      expectedInCents,
      receivedInCents,
    });
  }
}
