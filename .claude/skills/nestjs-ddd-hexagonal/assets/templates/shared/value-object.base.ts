// src/shared/domain/value-object.base.ts
// CAMADA: domain (shared kernel) — ZERO imports de framework.

/**
 * Value Object: identidade estrutural, imutável, auto-validante.
 *
 * Regras:
 *  - O construtor é `protected`: instanciação SEMPRE via factory estática
 *    (`create`, `fromCents`, `fromString`...). Isso permite normalizar a
 *    entrada antes de validar.
 *  - A restrição é `extends object`, NÃO `extends Record<string, unknown>`:
 *    uma `interface` do TypeScript não recebe index signature implícita e
 *    portanto NÃO satisfaz `Record<string, unknown>`. Com a restrição errada,
 *    todo VO cujo Props é declarado como `interface` falha a compilar.
 *  - `validate()` roda ANTES do freeze. Se lançar, o objeto nunca existe.
 *    Logo, "VO instanciado" é prova de "VO válido" em todo o resto do código.
 */
export abstract class ValueObject<Props extends object> {
  protected readonly props: Readonly<Props>;

  protected constructor(props: Props) {
    this.validate(props);
    this.props = Object.freeze({ ...props });
  }

  /** Lança uma subclasse de DomainError quando a invariante é violada. */
  protected abstract validate(props: Props): void;

  public equals(other?: ValueObject<Props> | null): boolean {
    if (other === null || other === undefined) return false;
    if (other.constructor !== this.constructor) return false;
    return this.serialize() === other.serialize();
  }

  /**
   * Comparação estrutural determinística.
   * NÃO use JSON.stringify direto: a ordem das chaves muda o resultado.
   * Aqui as chaves são ordenadas antes de serializar.
   */
  private serialize(): string {
    const entries = Object.entries(this.props as Record<string, unknown>).sort(
      ([left], [right]) => left.localeCompare(right),
    );
    return JSON.stringify(entries);
  }
}
