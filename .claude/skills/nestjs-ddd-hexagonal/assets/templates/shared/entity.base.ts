// src/shared/domain/entity.base.ts
// CAMADA: domain (shared kernel) — ZERO imports de framework.

/**
 * Entity: identidade por ID, estado mutável através de métodos de negócio.
 *
 * `props` é `protected` de propósito: nada fora da entidade escreve nele.
 * Não exponha setters públicos — exponha VERBOS de negócio (`settle`,
 * `cancel`, `rename`). Setter público = modelo anêmico disfarçado.
 */
export abstract class Entity<Props> {
  protected readonly _id: string;
  protected props: Props;

  protected constructor(id: string, props: Props) {
    this._id = id;
    this.props = props;
  }

  public get id(): string {
    return this._id;
  }

  public equals(other?: Entity<Props> | null): boolean {
    if (other === null || other === undefined) return false;
    if (other.constructor !== this.constructor) return false;
    return this._id === other._id;
  }
}
