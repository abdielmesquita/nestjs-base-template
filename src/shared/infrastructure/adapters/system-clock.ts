// CAMADA: infrastructure

import { Injectable } from '@nestjs/common';
import { Clock } from '../../application/ports/clock.port';

/**
 * The only place in the application allowed to ask the operating system what
 * time it is. Everything else injects CLOCK and is therefore testable with a
 * fixed instant.
 */
@Injectable()
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
