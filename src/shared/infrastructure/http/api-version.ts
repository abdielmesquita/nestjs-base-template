// CAMADA: infrastructure

/**
 * Single source of truth for the URI API version.
 *
 * Consumed by main.ts (as the routing defaultVersion) and by
 * SystemInfoController (as the advertised version), so the number the service
 * reports can never drift from the prefix it actually serves.
 */
export const API_VERSION = 1;
