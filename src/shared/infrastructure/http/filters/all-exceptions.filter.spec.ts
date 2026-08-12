// CAMADA: infrastructure

import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface SentBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
  path?: string;
  correlationId?: string;
  timestamp: string;
}

function makeHost(): {
  host: ArgumentsHost;
  status: jest.Mock<{ send: jest.Mock<void, [SentBody]> }, [number]>;
  send: jest.Mock<void, [SentBody]>;
} {
  const send = jest.fn<void, [SentBody]>();
  const status = jest.fn<{ send: typeof send }, [number]>(() => ({ send }));

  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ id: 'corr-1', url: '/api/v1/things' }),
    }),
  } as unknown as ArgumentsHost;

  return { host, status, send };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;
  let errorLog: jest.SpyInstance;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    // The filter logs incidents on purpose; silence it so a passing run is
    // not buried in stack traces.
    errorLog = jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });

  afterEach(() => {
    errorLog.mockRestore();
  });

  it('never leaks the thrown message of an unexpected error', () => {
    const { host, status, send } = makeHost();

    filter.catch(new TypeError('secret connection string leaked here'), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);

    const body = send.mock.calls[0][0];
    expect(body.code).toBe('INTERNAL.UNEXPECTED_ERROR');
    expect(body.message).toBe('Unexpected internal error.');
    expect(JSON.stringify(body)).not.toContain('secret connection string');
  });

  it('logs a 5xx with its stack and the correlation id', () => {
    const { host } = makeHost();

    filter.catch(new TypeError('boom'), host);

    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining('correlationId=corr-1'),
      expect.stringContaining('TypeError: boom'),
    );
  });

  it('does not log a 4xx: it is the client’s problem, not an incident', () => {
    const { host } = makeHost();

    filter.catch(new NotFoundException(), host);

    expect(errorLog).not.toHaveBeenCalled();
  });

  it('preserves a payload already shaped by the ValidationPipe', () => {
    const { host, status, send } = makeHost();

    filter.catch(
      new BadRequestException({
        code: 'VALIDATION.INVALID_PAYLOAD',
        message: 'Invalid payload.',
        details: [{ field: 'name', constraints: ['must be a string'] }],
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);

    const body = send.mock.calls[0][0];
    expect(body.code).toBe('VALIDATION.INVALID_PAYLOAD');
    expect(body.message).toBe('Invalid payload.');
    expect(body.details).toEqual([
      { field: 'name', constraints: ['must be a string'] },
    ]);
  });

  it('derives a code from the status for a built-in Nest exception', () => {
    const { host, send } = makeHost();

    filter.catch(new NotFoundException('Cannot GET /nope'), host);

    const body = send.mock.calls[0][0];
    expect(body.code).toBe('HTTP.404');
    expect(body.message).toBe('Cannot GET /nope');
  });

  it('always carries path, correlation id and timestamp', () => {
    const { host, send } = makeHost();

    filter.catch(new Error('anything'), host);

    const body = send.mock.calls[0][0];
    expect(body.path).toBe('/api/v1/things');
    expect(body.correlationId).toBe('corr-1');
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });
});
