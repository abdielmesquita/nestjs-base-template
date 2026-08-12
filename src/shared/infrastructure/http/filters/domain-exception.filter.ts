// CAMADA: infrastructure

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import {
  DomainError,
  DomainErrorKind,
} from '../../../domain/errors/domain-error.base';

/**
 * This is the piece that pays for the "business failures are exceptions"
 * decision.
 *
 * The domain throws a DomainError carrying a SEMANTIC kind, and this filter is
 * the only place in the system that knows about HTTP status codes. That buys:
 *  - the domain never imports `@nestjs/common`;
 *  - swapping the transport (gRPC, a queue consumer) rewrites only this file;
 *  - every error response shares one shape, without repeating it per handler.
 *
 * The `code` (for example BILLING.INVOICE_NOT_FOUND) is a contract with the
 * client: stable, in English, versioned alongside the API. The `message` is
 * for humans and may be translated freely.
 */
const KIND_TO_STATUS: Record<DomainErrorKind, HttpStatus> = {
  [DomainErrorKind.INVARIANT_VIOLATION]: HttpStatus.UNPROCESSABLE_ENTITY, // 422
  [DomainErrorKind.NOT_FOUND]: HttpStatus.NOT_FOUND, // 404
  [DomainErrorKind.CONFLICT]: HttpStatus.CONFLICT, // 409
  [DomainErrorKind.FORBIDDEN_OPERATION]: HttpStatus.FORBIDDEN, // 403
  [DomainErrorKind.PRECONDITION_FAILED]: HttpStatus.UNPROCESSABLE_ENTITY, // 422
};

@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: DomainError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<{ id?: string; url?: string }>();

    const status =
      KIND_TO_STATUS[exception.kind] ?? HttpStatus.UNPROCESSABLE_ENTITY;

    // A business failure is expected flow rather than an incident: warn level,
    // no stack trace.
    this.logger.warn(
      `${exception.code} :: ${exception.message} :: ${JSON.stringify(exception.details)}`,
    );

    void reply.status(status).send({
      statusCode: status,
      code: exception.code,
      message: exception.message,
      details: exception.details,
      path: request.url,
      correlationId: request.id,
      timestamp: new Date().toISOString(),
    });
  }
}
