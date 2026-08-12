// src/shared/infrastructure/persistence/prisma/prisma-transaction.ts
// CAMADA: infrastructure

import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../../generated/prisma';
import { TransactionManager } from '../../../application/ports';
import { PrismaService } from './prisma.service';

/**
 * O PROBLEMA QUE ISTO RESOLVE
 * ---------------------------
 * `prisma.$transaction(tx => ...)` entrega um client `tx` que precisa ser
 * usado por TODAS as escritas da transação. Sem um mecanismo de propagação,
 * a única saída seria empurrar `tx` como parâmetro por toda a cadeia:
 *
 *    repo.save(invoice, tx)   // <- `tx` é tipo do Prisma na porta de domínio
 *
 * Isso vaza o ORM para dentro do contrato do domínio. Inaceitável.
 *
 * A SOLUÇÃO
 * ---------
 * `AsyncLocalStorage` (nativo do Node) mantém o `tx` no contexto assíncrono
 * da requisição. O repositório pergunta ao contexto qual client usar: se há
 * transação aberta, recebe o `tx`; se não há, recebe o client base.
 * O caso de uso continua chamando `repo.save(invoice)`, sem parâmetro extra.
 *
 * ANINHAMENTO: se já existe transação no contexto, `runInTransaction` apenas
 * executa o trabalho e participa da transação externa. SQL Server suporta
 * transações aninhadas de forma peculiar (só o COMMIT mais externo vale);
 * reentrar aqui evita depender desse comportamento.
 */
@Injectable()
export class PrismaTransactionContext {
  private readonly storage = new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(private readonly prisma: PrismaService) {}

  /** Client que o repositório deve usar AGORA. */
  public get client(): Prisma.TransactionClient {
    return this.storage.getStore() ?? this.prisma;
  }

  public get isInTransaction(): boolean {
    return this.storage.getStore() !== undefined;
  }

  public run<T>(tx: Prisma.TransactionClient, work: () => Promise<T>): Promise<T> {
    return this.storage.run(tx, work);
  }
}

@Injectable()
export class PrismaTransactionManager implements TransactionManager {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PrismaTransactionContext,
  ) {}

  public async runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.context.isInTransaction) {
      return work();
    }

    return this.prisma.$transaction((tx) => this.context.run(tx, work), {
      // READ COMMITTED é o default do SQL Server. Sob bloqueio pessimista,
      // leitor bloqueia escritor. Habilite READ_COMMITTED_SNAPSHOT no banco:
      //   ALTER DATABASE [db] SET READ_COMMITTED_SNAPSHOT ON;
      // Ver references/02-prisma-sqlserver.md.
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5_000,  // espera por conexão do pool
      timeout: 15_000, // tempo máximo da transação aberta
    });
  }
}
