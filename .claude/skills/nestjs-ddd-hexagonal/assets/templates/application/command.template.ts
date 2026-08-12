// src/modules/billing/application/use-cases/settle-invoice/settle-invoice.command.ts
// TEMPLATE: Command (entrada do caso de uso)
// CAMADA: application — ZERO class-validator, ZERO decorators do Nest.

/**
 * O Command é o CONTRATO DE ENTRADA da aplicação, independente do transporte.
 * O mesmo caso de uso deve poder ser disparado por HTTP, por consumidor de
 * fila ou por comando de CLI — todos montam este mesmo objeto.
 *
 * POR QUE não reaproveitar o DTO HTTP aqui:
 *  - o DTO carrega decorators de class-validator (dependência de infra);
 *  - o DTO segue o formato do contrato REST, que muda por motivos de API
 *    (versionamento, campo renomeado), não por motivos de negócio;
 *  - reaproveitar acopla a aplicação ao transporte e ao versionamento HTTP.
 * O custo é uma classe extra e uma linha de conversão no controller. Aceito.
 *
 * Tipos aqui são PRIMITIVOS. A conversão para Value Object acontece dentro
 * do caso de uso, para que a falha de conversão vire DomainError, capturada
 * pelo mesmo ExceptionFilter que trata o resto.
 */
export class SettleInvoiceCommand {
  constructor(
    public readonly invoiceId: string,
    public readonly amountInCents: number,
    public readonly currency: string,
    /** Quem disparou. Use para autorização e auditoria dentro do caso de uso. */
    public readonly requestedBy: string,
  ) {}
}
