// src/shared/infrastructure/persistence/prisma/prisma.service.ts
// CAMADA: infrastructure

import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaMssql } from '@prisma/adapter-mssql';
import { PrismaClient } from '../../../../../generated/prisma';

/**
 * PRISMA 7 + SQL SERVER: o acesso passa por DRIVER ADAPTER (`@prisma/adapter-mssql`,
 * que embrulha o driver `mssql`). A URL não vai mais no `datasource` do schema;
 * ela é configurada em `prisma.config.ts` para CLI/migrations, e o client em
 * runtime recebe o adapter.
 *
 * ATENÇÃO aos defaults de pool que MUDARAM na v7 (herdados do driver `mssql`):
 *   connectionTimeout: 15s (era 5s)   |   idleTimeoutMillis: 30s (era 300s)
 * Idle de 30s derruba conexões ociosas rápido. Em API com tráfego irregular,
 * fixe `pool.min` > 0 para não pagar handshake TLS a cada rajada.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      adapter: new PrismaMssql({
        server: process.env.MSSQL_HOST!,
        port: Number(process.env.MSSQL_PORT ?? 1433),
        database: process.env.MSSQL_DATABASE!,
        user: process.env.MSSQL_USER!,
        password: process.env.MSSQL_PASSWORD!,
        options: {
          encrypt: true,
          // Só em ambiente com certificado self-signed. NUNCA true em produção.
          trustServerCertificate: process.env.MSSQL_TRUST_CERT === 'true',
        },
        pool: {
          min: Number(process.env.MSSQL_POOL_MIN ?? 2),
          max: Number(process.env.MSSQL_POOL_MAX ?? 10),
          idleTimeoutMillis: Number(process.env.MSSQL_POOL_IDLE_MS ?? 30_000),
        },
      }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Conexão com SQL Server estabelecida.');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
