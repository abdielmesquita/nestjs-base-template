// src/shared/domain/errors/domain-error.base.ts
// CAMADA: domain (shared kernel) — ZERO imports de framework.

/**
 * Categoria SEMÂNTICA do erro. Não é status HTTP.
 *
 * Este enum é a ponte que permite ao domínio permanecer ignorante de HTTP:
 * o domínio declara "isto é um conflito"; o ExceptionFilter (infra) decide
 * que conflito vira 409. Trocar HTTP por gRPC/fila muda só o filter.
 */
export enum DomainErrorKind {
  /** Dado quebra uma regra estrutural do modelo. */
  INVARIANT_VIOLATION = 'INVARIANT_VIOLATION',
  /** Agregado referenciado não existe. */
  NOT_FOUND = 'NOT_FOUND',
  /** Estado atual impede a operação (duplicidade, concorrência). */
  CONFLICT = 'CONFLICT',
  /** Operação existe mas não é permitida para este ator/estado. */
  FORBIDDEN_OPERATION = 'FORBIDDEN_OPERATION',
  /** Pré-condição de negócio não satisfeita. */
  PRECONDITION_FAILED = 'PRECONDITION_FAILED',
}

export abstract class DomainError extends Error {
  public abstract readonly kind: DomainErrorKind;
  /** Código estável de contrato com o cliente. NÃO traduza, NÃO renomeie. */
  public abstract readonly code: string;

  public readonly details: Readonly<Record<string, unknown>>;

  protected constructor(message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = new.target.name;
    this.details = Object.freeze({ ...details });
    Object.setPrototypeOf(this, new.target.prototype); // necessário com target ES5/ES2015
    Error.captureStackTrace?.(this, new.target);
  }
}
