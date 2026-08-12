// src/modules/billing/domain/entities/invoice-line.entity.ts
// TEMPLATE: Entidade FILHA (dentro do agregado, sem repositório próprio)
// CAMADA: domain

import { Entity } from '../../../../shared/domain/entity.base';
import { Money } from '../value-objects/money.vo';
import { InvalidInvoiceLineError } from '../errors/invoice.errors';

interface InvoiceLineProps {
  description: string;
  quantity: number;
  unitPrice: Money;
}

/**
 * Entidade filha: tem identidade própria (`id`), mas NÃO é raiz de agregado.
 * Consequências práticas:
 *  - não existe `InvoiceLineRepository`;
 *  - só é criada/alterada através de métodos de `Invoice`;
 *  - não emite eventos — quem emite é a raiz.
 */
export class InvoiceLine extends Entity<InvoiceLineProps> {
  public static create(
    id: string,
    props: { description: string; quantity: number; unitPrice: Money },
  ): InvoiceLine {
    if (!Number.isInteger(props.quantity) || props.quantity <= 0) {
      throw new InvalidInvoiceLineError('Quantidade deve ser inteiro positivo.', {
        quantity: props.quantity,
      });
    }
    if (props.description.trim().length === 0) {
      throw new InvalidInvoiceLineError('Descrição da linha não pode ser vazia.');
    }
    return new InvoiceLine(id, { ...props, description: props.description.trim() });
  }

  /** Reidratação a partir do banco. Ver nota em invoice.aggregate.ts. */
  public static restore(id: string, props: InvoiceLineProps): InvoiceLine {
    return new InvoiceLine(id, props);
  }

  public get description(): string {
    return this.props.description;
  }

  public get quantity(): number {
    return this.props.quantity;
  }

  public get unitPrice(): Money {
    return this.props.unitPrice;
  }

  public get subtotal(): Money {
    return Money.fromCents(
      this.props.unitPrice.amountInCents * this.props.quantity,
      this.props.unitPrice.currency,
    );
  }
}
