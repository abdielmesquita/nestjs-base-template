// CAMADA: application (shared kernel) — ZERO imports de framework.

/** Tempo é dependência, não `new Date()` espalhado. Torna o domínio testável. */
export interface Clock {
  now(): Date;
}

export const CLOCK = Symbol('Clock');
