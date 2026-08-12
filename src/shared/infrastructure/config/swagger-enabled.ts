// CAMADA: infrastructure

/**
 * Resolves whether the OpenAPI documentation should be served.
 *
 * Default is environment-driven — off in production, on everywhere else — and
 * SWAGGER_ENABLED overrides it in both directions, so docs can be turned on in
 * production for an investigation, or off in development.
 *
 * Fails closed on purpose: only an explicit yes enables. A typo in the variable
 * leaves the schema withheld rather than accidentally exposed.
 *
 * Takes `env` as an argument rather than reading the global `process.env` so
 * the branch is testable without mutating global state.
 */
export function isSwaggerEnabled(env: NodeJS.ProcessEnv): boolean {
  const flag = env.SWAGGER_ENABLED?.trim().toLowerCase();

  if (flag) {
    return flag === 'true' || flag === '1';
  }

  return env.NODE_ENV !== 'production';
}
