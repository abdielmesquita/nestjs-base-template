// src/modules/billing/application/ports/payment-gateway.port.ts
// TEMPLATE: Porta de saída para integração externa
// CAMADA: application

/**
 * Portas de integração ficam em `application/ports` (não em `domain/ports`)
 * porque "gateway de pagamento" é necessidade de ORQUESTRAÇÃO, não conceito
 * da linguagem ubíqua do negócio de faturamento.
 *
 * REGRAS:
 *  1. O contrato é escrito na linguagem do SEU domínio, não na do fornecedor.
 *     `authorize(...)`, não `createStripePaymentIntent(...)`. Se o nome do
 *     fornecedor aparece na porta, a porta já falhou.
 *  2. Falha do fornecedor é traduzida pelo ADAPTER em erro do seu domínio ou
 *     em um resultado tipado. O caso de uso nunca vê `AxiosError`.
 *  3. Tipos de entrada e saída são primitivos ou tipos definidos aqui.
 */
export interface AuthorizePaymentInput {
  invoiceId: string;
  amountInCents: number;
  currency: string;
  customerReference: string;
  idempotencyKey: string;
}

export type AuthorizePaymentResult =
  | { outcome: 'AUTHORIZED'; providerTransactionId: string; authorizedAt: Date }
  | { outcome: 'DECLINED'; reasonCode: string }
  | { outcome: 'PENDING'; providerTransactionId: string };

export interface PaymentGateway {
  authorize(input: AuthorizePaymentInput): Promise<AuthorizePaymentResult>;
  void(providerTransactionId: string, idempotencyKey: string): Promise<void>;
}

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
