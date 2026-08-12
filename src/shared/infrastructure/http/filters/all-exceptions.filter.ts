// CAMADA: infrastructure

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';

interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

/** A plain number: getStatus() returns number, not the HttpStatus enum. */
const SERVER_ERROR_FLOOR = 500;

/**
 * The floor of the error handling: nothing escapes past this.
 *
 * DomainExceptionFilter handles expected business failures. Everything else —
 * a TypeError, a driver timeout, a bug — would otherwise reach Nest's default
 * handler, which answers in a different shape and without the correlation id,
 * leaving the response impossible to tie back to a log line.
 *
 * Registration order matters: Nest walks the global filter list backwards, so
 * this one is registered FIRST and the more specific filters after it.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<{ id?: string; url?: string }>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const body: ErrorBody = isHttp
      ? describeHttpException(exception, status)
      : {
          code: 'INTERNAL.UNEXPECTED_ERROR',
          // Never the thrown message: it can carry a query, a path or a
          // credential. The correlation id is what ties this to the real cause.
          message: 'Unexpected internal error.',
        };

    // 4xx is the client's problem and stays out of the error log; 5xx and
    // anything non-HTTP is an incident and is logged with its stack.
    if (status >= SERVER_ERROR_FLOOR) {
      this.logger.error(
        `${body.code} :: ${request.url ?? '-'} :: correlationId=${request.id ?? '-'}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    void reply.status(status).send({
      statusCode: status,
      ...body,
      path: request.url,
      correlationId: request.id,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Preserves a payload an upstream filter or pipe already shaped — the
 * ValidationPipe's { code, message, details } survives untouched — and falls
 * back to a status-derived code for Nest's built-in exceptions.
 */
function describeHttpException(
  exception: HttpException,
  status: number,
): ErrorBody {
  const response = exception.getResponse();

  if (typeof response === 'string') {
    return { code: `HTTP.${status}`, message: response };
  }

  const payload = response as Record<string, unknown>;

  return {
    code: typeof payload.code === 'string' ? payload.code : `HTTP.${status}`,
    message:
      typeof payload.message === 'string' ? payload.message : exception.message,
    details: payload.details,
  };
}
