// CAMADA: domain (shared kernel) — ZERO imports de framework.

/**
 * The SEMANTIC category of a failure. Not an HTTP status.
 *
 * This enum is what lets the domain stay ignorant of HTTP: the domain states
 * "this is a conflict" and the exception filter, in infrastructure, decides
 * that a conflict answers 409. Swapping HTTP for gRPC or a queue consumer
 * rewrites the filter and nothing else.
 */
export enum DomainErrorKind {
  /** Data breaks a structural rule of the model. */
  INVARIANT_VIOLATION = 'INVARIANT_VIOLATION',
  /** The referenced aggregate does not exist. */
  NOT_FOUND = 'NOT_FOUND',
  /** The current state blocks the operation (duplicate, concurrency). */
  CONFLICT = 'CONFLICT',
  /** The operation exists but is not allowed for this actor or state. */
  FORBIDDEN_OPERATION = 'FORBIDDEN_OPERATION',
  /** A business precondition is not satisfied. */
  PRECONDITION_FAILED = 'PRECONDITION_FAILED',
}

export abstract class DomainError extends Error {
  public abstract readonly kind: DomainErrorKind;
  /**
   * Stable contract with the client. Do NOT translate it and do NOT rename it:
   * the human-readable message is the field that may change freely.
   */
  public abstract readonly code: string;

  public readonly details: Readonly<Record<string, unknown>>;

  protected constructor(
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = new.target.name;
    this.details = Object.freeze({ ...details });
    // Required when targeting ES5/ES2015: without it, instanceof breaks across
    // the subclass chain.
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, new.target);
  }
}
