// CAMADA: application (shared kernel) — ZERO imports de framework.

/**
 * Fronteira transacional explícita, controlada pelo CASO DE USO.
 * O repositório não abre transação — quem sabe onde a unidade de trabalho
 * começa e termina é a aplicação.
 */
export interface TransactionManager {
  runInTransaction<T>(work: () => Promise<T>): Promise<T>;
}

export const TRANSACTION_MANAGER = Symbol('TransactionManager');
