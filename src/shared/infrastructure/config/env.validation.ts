// CAMADA: infrastructure

import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

/** pino's levels, plus 'silent' to switch logging off entirely. */
export const LOG_LEVELS = [
  'fatal',
  'error',
  'warn',
  'info',
  'debug',
  'trace',
  'silent',
] as const;

/**
 * Shape of the cross-cutting environment. Variables belonging to a single
 * module — an upstream API, a database — are NOT declared here: each module
 * validates its own namespace, so a developer without credentials for one of
 * them can still boot the application.
 */
export class EnvironmentVariables {
  /**
   * Deliberately a free-form string rather than an enum. Only 'production' is
   * ever special-cased; constraining the values would make a deploy with
   * NODE_ENV=staging or homolog fail to boot for no benefit.
   */
  @IsOptional()
  @IsString()
  NODE_ENV?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  /**
   * Kept as a raw string on purpose. Parsing it is policy owned by
   * isSwaggerEnabled(), which fails closed; validating it as a boolean here
   * would duplicate that rule and could contradict it.
   */
  @IsOptional()
  @IsString()
  SWAGGER_ENABLED?: string;

  /**
   * Validated as an enum, unlike NODE_ENV: pino rejects an unknown level at
   * runtime, so catching the typo at boot is strictly better than discovering
   * it when the first log line is written.
   */
  @IsOptional()
  @IsIn(LOG_LEVELS)
  LOG_LEVEL?: string;

  /**
   * Comma-separated list of allowed origins. Kept raw here; splitting is policy
   * owned by parseCorsOrigins(), which fails closed on an empty value.
   */
  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;
}

/**
 * Runs during ConfigModule initialisation, i.e. inside NestFactory.create() —
 * so a malformed value aborts startup before any port is bound.
 */
export function validate(raw: Record<string, unknown>): EnvironmentVariables {
  const parsed = plainToInstance(EnvironmentVariables, raw, {
    // Only PORT needs coercion; env values are always strings.
    enableImplicitConversion: true,
    excludeExtraneousValues: false,
  });

  const errors = validateSync(parsed, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');

    throw new Error(`Invalid environment configuration -> ${details}`);
  }

  return parsed;
}
