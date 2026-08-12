// src/modules/billing/domain/ports/invoice.repository.ts
// TEMPLATE: Porta de repositório (interface + token de DI)
// CAMADA: domain

import { Invoice } from '../entities/invoice.aggregate';

/**
 * POR QUE a porta de repositório mora em `domain` e não em `application`:
 * o repositório é uma COLEÇÃO do agregado expressa na linguagem ubíqua
 * ("busque a fatura", "guarde a fatura"). Ele pertence ao vocabulário do
 * domínio. Já portas de INTEGRAÇÃO (gateway de pagamento, e-mail) descrevem
 * necessidades de orquestração e ficam em `application/ports`.
 *
 * REGRAS DO CONTRATO:
 *  1. Assinaturas falam SÓ de tipos de domínio e primitivos.
 *     Nada de `Prisma.InvoiceWhereInput`, `select`, `include`, `orderBy`.
 *  2. Nada de paginação/filtro arbitrário aqui. Listagem e busca com filtro
 *     são LEITURA e vão para um Query Port (application/ports) que devolve
 *     DTO plano, sem passar pelo agregado. Ver 01-architecture.md §Leitura.
 *  3. `save` recebe o agregado INTEIRO. Não existe `updateStatus(id, status)`
 *     — isso é o banco vazando para dentro do domínio.
 *  4. `findById` devolve `null`, não lança. Traduzir ausência em erro é
 *     decisão do caso de uso, que conhece o contexto.
 */
export interface InvoiceRepository {
  findById(id: string): Promise<Invoice | null>;
  findByNumber(number: string): Promise<Invoice | null>;
  existsByNumber(number: string): Promise<boolean>;
  /** Upsert do agregado inteiro, incluindo as entidades filhas. */
  save(invoice: Invoice): Promise<void>;
  delete(id: string): Promise<void>;
}

/**
 * Interface TypeScript não existe em runtime, então o Nest não consegue
 * injetá-la por tipo. O token é o handle em runtime. Convenção:
 * SCREAMING_SNAKE_CASE + Symbol (Symbol evita colisão entre módulos).
 */
export const INVOICE_REPOSITORY = Symbol('InvoiceRepository');
