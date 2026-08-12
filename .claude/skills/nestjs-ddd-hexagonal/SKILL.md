---
name: nestjs-ddd-hexagonal
description: Padrão de arquitetura DDD + hexagonal (Ports and Adapters) para backends NestJS com Prisma, MS SQL Server, Fastify e class-validator. Use SEMPRE que a tarefa envolver backend NestJS — criar um endpoint, um CRUD, um caso de uso, um repositório, um serviço, um módulo, uma migration Prisma, ou refatorar código NestJS existente — mesmo que o usuário não mencione DDD, arquitetura hexagonal ou camadas. Use também para revisão de código NestJS, para decidir onde um arquivo deve morar, e para qualquer modelagem de schema Prisma com provider sqlserver.
---

# NestJS + DDD + Hexagonal

Diretiva de arquitetura deste template, com templates prontos para cada artefato.

## Regra única

Dependências apontam **para dentro**: `infrastructure → application → domain`.

- `domain` — regra de negócio. Zero framework. Zero Prisma. Zero HTTP.
- `application` — casos de uso e orquestração. Zero framework.
- `infrastructure` — controllers, Prisma, Fastify, integrações. Pode tudo.

Teste de sanidade: apagando `infrastructure/`, as outras duas ainda compilam.

## Antes de escrever qualquer código

1. Leia `references/01-architecture.md` — estrutura de pastas, decisões travadas (D-01 a D-06), enforcement por ESLint e tabela de antipadrões.
2. Se envolver Prisma ou schema, leia `references/02-prisma-sqlserver.md` **antes de modelar**. O conector `sqlserver` tem restrições que mudam o desenho do domínio (sem `enum`, sem `Json`, cascade limitado). Ignorá-las custa retrabalho, não ajuste.
3. Se for um caso de uso novo, siga a ordem de `references/03-workflow.md`: domínio primeiro, controller por último.

## Decisões já tomadas — não reabra sem pedido explícito

| # | Decisão |
|---|---|
| D-01 | Modelo de domínio **rico**: entidades com comportamento, invariantes no construtor/factory, VO onde há invariante. Sem setter público. |
| D-02 | Falha de negócio via **`DomainError` + `DomainExceptionFilter`**. O domínio expõe `kind` semântico; só o filter conhece status HTTP. |
| D-03 | Repositório devolve **agregado de domínio**, com **mapper explícito** por agregado. `save()` recebe o agregado inteiro. |
| D-04 | `application/` **não importa `@nestjs/*`**. Casos de uso são classes puras, ligadas por `useFactory` no módulo. (Reversível — ver ADR.) |
| D-05 | Uma transação = um agregado. Fronteira transacional controlada pelo caso de uso, via porta `TransactionManager`. |
| D-06 | Eventos drenados e publicados **depois do `save`**, dentro da transação. |

## Mapa de templates

Todos em `assets/templates/`. São código funcional, não esqueleto: use o agregado `Invoice` do contexto `billing` como referência e renomeie.

**Kernel — copie uma vez por projeto, sem alterar** (`shared/`)
`value-object.base.ts` · `entity.base.ts` · `aggregate-root.base.ts` · `domain-event.base.ts` · `domain-error.base.ts` · `ports.shared.ts`

**Domínio** (`domain/`)
| Preciso de… | Template |
|---|---|
| Conceito com invariante (dinheiro, documento, e-mail) | `value-object.template.ts` |
| Estado com transições legais (substitui o enum ausente) | `enum-value-object.template.ts` |
| Entidade filha dentro do agregado | `entity.template.ts` |
| Raiz do agregado | `aggregate-root.template.ts` |
| Erro de negócio | `domain-error.template.ts` |
| Fato relevante para outro contexto | `domain-event.template.ts` |
| Contrato de persistência do agregado | `repository.port.template.ts` |
| Regra entre dois agregados | `domain-service.template.ts` |

**Aplicação** (`application/`)
`command.template.ts` · `use-case.template.ts` · `output.template.ts` · `query.port.template.ts` (leitura/listagem) · `outbound.port.template.ts` (integração externa)

**Infraestrutura** (`infrastructure/`)
`prisma.service.ts` · `transaction-manager.adapter.ts` · `prisma-mapper.template.ts` · `prisma-repository.template.ts` · `query.adapter.template.ts` · `http-dto.template.ts` · `controller.template.ts` · `presenter.template.ts` · `domain-exception.filter.ts` · `module.template.ts` · `shared-infrastructure.module.ts`

**Bootstrap e schema**
`bootstrap/main.ts` (Fastify + ValidationPipe) · `prisma/schema.prisma` · `prisma/prisma.config.ts`

**Testes** (`tests/`)
`aggregate.spec.template.ts` · `use-case.spec.template.ts` · `in-memory-repository.template.ts` (fakes) · `repository.int-spec.template.ts`

## Renomeação

| Referência | Substitua por |
|---|---|
| `billing` | nome do bounded context |
| `Invoice` / `invoice` | nome do agregado |
| `InvoiceLine` | entidade filha |
| `Money`, `InvoiceStatus` | seus Value Objects |
| `settle` / `SettleInvoice` | verbo de negócio do caso de uso |
| `BILLING.` | prefixo dos códigos de erro do contexto |

## Erros que a skill existe para prevenir

- Regra de negócio no caso de uso (`if` sobre estado do agregado) → mova para o agregado.
- `Prisma.*` ou `@nestjs/*` importado em `domain/` ou `application/`.
- Repositório com `where`, `include` ou `select` no contrato → é Query Port.
- `try/catch` de `DomainError` no controller → o filter global já trata.
- `Invoice.create()` no mapper → é `Invoice.restore()`; `create` reemite eventos a cada leitura.
- `enum` no `schema.prisma` com provider `sqlserver` → não compila.
- `Prisma.Decimal` cruzando para o domínio → converta no mapper.
- `jest.fn()` como repositório em teste de caso de uso → use o fake em memória.

## Validação: dois lugares, dois propósitos

- **class-validator no DTO HTTP** valida **formato** (é inteiro? é UUID? campo existe?) → `400`.
- **Value Object / agregado** valida **regra de negócio** (bate com o total? pode transicionar?) → `422`/`409` via `DomainError`.

Não é duplicação: outro transporte (fila, cron) monta o Command sem passar pelo DTO. A invariante real mora no domínio.
