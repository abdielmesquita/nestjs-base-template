// src/modules/billing/application/ports/invoice-query.port.ts
// TEMPLATE: Porta de LEITURA (read model)
// CAMADA: application

/**
 * POR QUE listagem NÃO passa pelo repositório do agregado:
 * carregar 200 faturas com todas as linhas, montar 200 agregados com seus
 * Value Objects e descartar 90% dos campos para renderizar uma tabela é
 * desperdício puro — e força o repositório a expandir seu contrato até virar
 * um wrapper do Prisma.
 *
 * Leitura tem contrato próprio: entra filtro plano, sai DTO plano. O adapter
 * pode usar `select` do Prisma ou `$queryRaw` direto. Nenhum agregado é
 * instanciado. Isto é a separação leitura/escrita (CQRS "leve"), sem
 * event sourcing e sem banco separado.
 *
 * REGRA: o Query Port NUNCA escreve. Escrita é sempre via agregado.
 */
export interface InvoiceListFilter {
  customerId?: string;
  status?: string;
  issuedFrom?: Date;
  issuedTo?: Date;
  page: number;
  pageSize: number;
}

export interface InvoiceListItem {
  id: string;
  number: string;
  customerId: string;
  status: string;
  totalInCents: number;
  currency: string;
  issuedAt: string | null;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InvoiceQuery {
  list(filter: InvoiceListFilter): Promise<PaginatedResult<InvoiceListItem>>;
  findDetailById(id: string): Promise<InvoiceListItem | null>;
}

export const INVOICE_QUERY = Symbol('InvoiceQuery');
