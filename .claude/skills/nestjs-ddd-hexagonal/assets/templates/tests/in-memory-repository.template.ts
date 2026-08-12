// test/fakes/in-memory-invoice.repository.ts
// TEMPLATE: Fake de repositório para teste de caso de uso

import { InvoiceRepository } from '../../src/modules/billing/domain/ports/invoice.repository';
import { Invoice } from '../../src/modules/billing/domain/entities/invoice.aggregate';

/**
 * FAKE, não MOCK — a distinção importa.
 *
 * Mock (`jest.fn()`) verifica que um método foi chamado. Você acaba testando
 * a IMPLEMENTAÇÃO: qualquer refatoração quebra o teste mesmo com o
 * comportamento intacto.
 *
 * Fake implementa a porta de verdade, com armazenamento em memória. O teste
 * verifica o COMPORTAMENTO ("depois do caso de uso, a fatura salva está
 * liquidada"), e sobrevive a refatorações.
 *
 * Bônus: se o fake é difícil de escrever, a porta está mal desenhada.
 */
export class InMemoryInvoiceRepository implements InvoiceRepository {
  public readonly items = new Map<string, Invoice>();

  public seed(invoice: Invoice): void {
    this.items.set(invoice.id, invoice);
  }

  async findById(id: string): Promise<Invoice | null> {
    return this.items.get(id) ?? null;
  }

  async findByNumber(number: string): Promise<Invoice | null> {
    return [...this.items.values()].find((i) => i.number === number) ?? null;
  }

  async existsByNumber(number: string): Promise<boolean> {
    return [...this.items.values()].some((i) => i.number === number);
  }

  async save(invoice: Invoice): Promise<void> {
    this.items.set(invoice.id, invoice);
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }
}

/** Executa o trabalho direto: sem transação real, a semântica é preservada. */
export class NoopTransactionManager {
  async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}

export class CollectingEventPublisher {
  public readonly published: unknown[] = [];
  async publishAll(events: readonly unknown[]): Promise<void> {
    this.published.push(...events);
  }
}

export class FixedClock {
  constructor(private readonly fixed: Date) {}
  now(): Date {
    return this.fixed;
  }
}

export class SequentialIdGenerator {
  private counter = 0;
  generate(): string {
    this.counter += 1;
    return `id-${this.counter}`;
  }
}
