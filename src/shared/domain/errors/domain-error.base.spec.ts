// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { DomainError, DomainErrorKind } from './domain-error.base';

class InvoiceNotFound extends DomainError {
  readonly kind = DomainErrorKind.NOT_FOUND;
  readonly code = 'BILLING.INVOICE_NOT_FOUND';

  constructor(invoiceId: string) {
    super(`Invoice ${invoiceId} was not found.`, { invoiceId });
  }
}

class InvoiceAlreadySettled extends DomainError {
  readonly kind = DomainErrorKind.CONFLICT;
  readonly code = 'BILLING.INVOICE_ALREADY_SETTLED';

  constructor() {
    super('Invoice is already settled.');
  }
}

describe('DomainError', () => {
  it('keeps the message', () => {
    expect(new InvoiceNotFound('inv-1').message).toBe(
      'Invoice inv-1 was not found.',
    );
  });

  it('carries the semantic kind and the client-facing code from the subclass', () => {
    const error = new InvoiceNotFound('inv-1');

    // DomainExceptionFilter maps kind -> HTTP status and passes code through.
    expect(error.kind).toBe(DomainErrorKind.NOT_FOUND);
    expect(error.code).toBe('BILLING.INVOICE_NOT_FOUND');
  });

  describe('prototype chain', () => {
    // Without the setPrototypeOf call in the base constructor, subclassing a
    // built-in Error breaks instanceof under an ES5/ES2015 target — and every
    // `catch (e) { if (e instanceof DomainError) }` silently stops matching.
    it('is an instance of its own class, of DomainError and of Error', () => {
      const error = new InvoiceNotFound('inv-1');

      expect(error).toBeInstanceOf(InvoiceNotFound);
      expect(error).toBeInstanceOf(DomainError);
      expect(error).toBeInstanceOf(Error);
    });

    it('does not match a sibling error class', () => {
      expect(new InvoiceNotFound('inv-1')).not.toBeInstanceOf(
        InvoiceAlreadySettled,
      );
    });
  });

  it('names itself after the concrete subclass, not after DomainError', () => {
    expect(new InvoiceNotFound('inv-1').name).toBe('InvoiceNotFound');
    expect(new InvoiceAlreadySettled().name).toBe('InvoiceAlreadySettled');
  });

  it('captures a stack trace', () => {
    expect(new InvoiceNotFound('inv-1').stack).toEqual(expect.any(String));
  });

  describe('details', () => {
    it('defaults to an empty object when the subclass passes none', () => {
      expect(new InvoiceAlreadySettled().details).toEqual({});
    });

    it('exposes what the subclass passed', () => {
      expect(new InvoiceNotFound('inv-1').details).toEqual({
        invoiceId: 'inv-1',
      });
    });

    it('is frozen: the payload reported to the client cannot be edited later', () => {
      expect(Object.isFrozen(new InvoiceNotFound('inv-1').details)).toBe(true);
    });

    it('is a copy, so mutating the caller-owned object cannot reach inside', () => {
      class WithDetails extends DomainError {
        readonly kind = DomainErrorKind.INVARIANT_VIOLATION;
        readonly code = 'TEST.WITH_DETAILS';

        constructor(details: Record<string, unknown>) {
          super('boom', details);
        }
      }

      const details = { attempt: 1 };
      const error = new WithDetails(details);

      details.attempt = 99;

      expect(error.details.attempt).toBe(1);
    });
  });

  it('covers every kind the filter knows how to map', () => {
    // A new kind added here without a matching status in the filter would fall
    // through to its default; keeping the list asserted makes that visible.
    expect(Object.values(DomainErrorKind)).toEqual([
      'INVARIANT_VIOLATION',
      'NOT_FOUND',
      'CONFLICT',
      'FORBIDDEN_OPERATION',
      'PRECONDITION_FAILED',
    ]);
  });
});
