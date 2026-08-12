// src/shared/domain/domain-event.base.ts
// CAMADA: domain (shared kernel) — ZERO imports de framework.

/**
 * Fato passado e imutável do domínio. Nome SEMPRE no passado
 * (`InvoiceSettled`, nunca `SettleInvoice`).
 *
 * `payload` carrega apenas dados primitivos: o evento pode atravessar
 * processo (fila, outbox) e não pode arrastar objetos de domínio junto.
 */
export abstract class DomainEvent {
  public readonly occurredAt: Date;

  protected constructor(
    public readonly aggregateId: string,
    occurredAt?: Date,
  ) {
    this.occurredAt = occurredAt ?? new Date();
  }

  /** Identificador estável usado no roteamento/serialização. */
  public abstract get eventName(): string;

  /** Dados primitivos serializáveis. Sem entidades, sem VOs. */
  public abstract get payload(): Record<string, unknown>;
}
