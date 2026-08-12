// src/main.ts — bootstrap com Fastify
// CAMADA: infrastructure

import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { BadRequestException, ValidationPipe, VersioningType } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AppModule } from './app.module';
import { DomainExceptionFilter } from './shared/infrastructure/http/filters/domain-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      // ID de correlação por requisição — usado pelo DomainExceptionFilter.
      genReqId: () => randomUUID(),
      trustProxy: true,
      bodyLimit: 1_048_576,
    }),
  );

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({
      // Remove campos não declarados no DTO.
      whitelist: true,
      // Rejeita explicitamente em vez de silenciar: campo extra costuma ser
      // erro do cliente ou tentativa de mass assignment.
      forbidNonWhitelisted: true,
      // Instancia a classe do DTO (necessário para @Type do class-transformer).
      transform: true,
      transformOptions: {
        // NÃO habilite. A conversão implícita transforma "abc" em NaN e
        // qualquer string não-vazia em `true`. Use @Type() explícito no DTO.
        enableImplicitConversion: false,
      },
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION.INVALID_PAYLOAD',
          message: 'Payload inválido.',
          details: errors.map((e) => ({
            field: e.property,
            constraints: Object.values(e.constraints ?? {}),
          })),
        }),
    }),
  );

  // Ordem importa: o Nest avalia os filters do mais específico ao mais
  // genérico, de trás para frente na lista de registro.
  app.useGlobalFilters(new DomainExceptionFilter());

  await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
}

void bootstrap();
