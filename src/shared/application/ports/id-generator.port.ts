// CAMADA: application (shared kernel) — ZERO imports de framework.

/** Geração de identidade. Permite ID determinístico em teste. */
export interface IdGenerator {
  generate(): string;
}

export const ID_GENERATOR = Symbol('IdGenerator');
