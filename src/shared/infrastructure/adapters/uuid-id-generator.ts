// CAMADA: infrastructure

import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { IdGenerator } from '../../application/ports/id-generator.port';

/**
 * UUID v4 from node:crypto — no dependency, and cryptographically random, so
 * an id is not guessable from a previous one.
 */
@Injectable()
export class UuidIdGenerator implements IdGenerator {
  generate(): string {
    return randomUUID();
  }
}
