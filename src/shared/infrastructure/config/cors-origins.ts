// CAMADA: infrastructure

/**
 * Parses CORS_ORIGINS into the list of allowed origins.
 *
 * Fail-closed, same principle as isSwaggerEnabled(): an unset or empty variable
 * yields an empty list, and an empty list means CORS is never enabled — the
 * browser then blocks cross-origin calls. Forgetting to configure the variable
 * can only be too restrictive, never too permissive.
 *
 * A single `*` entry means "any origin" and is resolved by the caller.
 */
export function parseCorsOrigins(env: NodeJS.ProcessEnv): string[] {
  return (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
