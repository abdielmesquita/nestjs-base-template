// src/shared/infrastructure/http/filters/domain-exception.filter.ts
// CAMADA: infrastructure

import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { DomainError, DomainErrorKind } from '../../../domain/errors/domain-error.base';

/**
 * ESTA É A PEÇA QUE PAGA A DECISÃO "erro de negócio via exception".
 *
 * O domínio lança `DomainError` com um `kind` SEMÂNTICO. Este filter é o
 * ÚNICO ponto do sistema que conhece status HTTP. Consequências:
 *  - o domínio nunca importa `@nestjs/common`;
 *  - trocar o transporte (gRPC, consumidor de fila) exige reescrever só isto;
 *  - a resposta de erro tem formato único em toda a API, sem repetição.
 *
 * O `code` (ex.: BILLING.INVOICE_NOT_FOUND) é contrato com o cliente:
 * estável, em inglês, versionado junto com a API. O `message` é humano e
 * pode ser traduzido livremente.
 */
const KIND_TO_STATUS: Record<DomainErrorKind, HttpStatus> = {
  [DomainErrorKind.INVARIANT_VIOLATION]: HttpStatus.UNPROCESSABLE_ENTITY, // 422
  [DomainErrorKind.NOT_FOUND]: HttpStatus.NOT_FOUND,                      // 404
  [DomainErrorKind.CONFLICT]: HttpStatus.CONFLICT,                        // 409
  [DomainErrorKind.FORBIDDEN_OPERATION]: HttpStatus.FORBIDDEN,            // 403
  [DomainErrorKind.PRECONDITION_FAILED]: HttpStatus.UNPROCESSABLE_ENTITY, // 422
};

@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: DomainError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<{ id?: string; url?: string }>();

    const status = KIND_TO_STATUS[exception.kind] ?? HttpStatus.UNPROCESSABLE_ENTITY;

    // Erro de negócio é fluxo esperado, não incidente: log em warn, sem stack.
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
