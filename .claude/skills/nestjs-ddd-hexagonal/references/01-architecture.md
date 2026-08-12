# Arquitetura — regras, decisões e enforcement

## 1. Regra de dependência (a única regra inegociável)

As dependências apontam **para dentro**. Sempre.

```
infrastructure  ──►  application  ──►  domain
   (Nest, Prisma,      (casos de uso,      (regras, agregados,
    Fastify, HTTP)      orquestração)       VOs, eventos)
```

| Camada | PODE importar | NÃO PODE importar |
|---|---|---|
| `domain` | apenas `domain` e stdlib do Node | `@nestjs/*`, `@prisma/*`, `class-validator`, `class-transformer`, `fastify`, `axios`, qualquer `infrastructure` ou `application` |
| `application` | `domain` e `application` | `@nestjs/*`, `@prisma/*`, `class-validator`, `fastify`, qualquer `infrastructure` |
| `infrastructure` | tudo | — |

**Como a inversão acontece na prática:** a camada de aplicação precisa gravar no banco, mas não pode conhecer o Prisma. Então ela declara a *interface* (`InvoiceRepository`) e a infraestrutura *implementa* essa interface. A seta de dependência do código aponta de infra → domínio, enquanto a seta do fluxo de execução aponta de aplicação → infra. Essa é a inversão de dependência que a hexagonal exige.

**Teste de sanidade:** apague a pasta `infrastructure/` inteira. `domain/` e `application/` ainda compilam? Se não, a regra está quebrada.

## 2. Estrutura de pastas

```
src/
├── shared/                                  # kernel — sem regra de negócio específica
│   ├── domain/
│   │   ├── entity.base.ts
│   │   ├── aggregate-root.base.ts
│   │   ├── value-object.base.ts
│   │   ├── domain-event.base.ts
│   │   └── errors/domain-error.base.ts
│   ├── application/ports/                   # TransactionManager, Clock, IdGenerator, EventPublisher
│   └── infrastructure/
│       ├── persistence/prisma/              # PrismaService, PrismaTransactionContext/Manager
│       ├── http/filters/                    # DomainExceptionFilter
│       └── events/
│
└── modules/<contexto>/                      # um bounded context = um módulo
    ├── domain/
    │   ├── entities/                        # agregados e entidades filhas
    │   ├── value-objects/
    │   ├── events/
    │   ├── errors/
    │   ├── services/                        # domain services (raros)
    │   └── ports/                           # portas de repositório
    ├── application/
    │   ├── use-cases/<caso-de-uso>/         # command + use-case + output juntos
    │   └── ports/                           # portas de leitura e de integração
    ├── infrastructure/
    │   ├── http/{controllers,dtos,presenters}/
    │   ├── persistence/prisma/{repositories,mappers,queries}/
    │   └── integrations/
    └── <contexto>.module.ts
```

**Agrupamento por caso de uso, não por tipo de arquivo.** `use-cases/settle-invoice/` contém command, use-case e output juntos. Motivo: eles mudam pelo mesmo motivo, na mesma hora. Espalhá-los em `commands/`, `use-cases/` e `dtos/` transforma cada alteração em navegação por três pastas.

## 3. Onde cada porta mora — e por quê

| Porta | Local | Justificativa |
|---|---|---|
| Repositório do agregado | `domain/ports/` | É coleção do agregado na linguagem ubíqua. Faz parte do vocabulário do negócio. |
| Query / read model | `application/ports/` | Leitura é necessidade de apresentação, não conceito de negócio. |
| Integração externa (gateway, e-mail, storage) | `application/ports/` | Descreve necessidade de orquestração. Não pertence à linguagem do domínio. |
| Transação, relógio, ID | `shared/application/ports/` | Infraestrutura transversal, usada por todos os contextos. |

## 4. Decisões travadas (ADRs curtos)

### D-01 — Modelo de domínio rico
Entidades têm comportamento; invariantes validadas no construtor/factory. Setters públicos são proibidos — exponha verbos de negócio.
**Consequência:** um agregado instanciado é, por construção, um agregado válido. Nenhum código a jusante precisa revalidar.
**Custo aceito:** mais código no domínio; a persistência exige mapper.

### D-02 — Erro de negócio via exception + ExceptionFilter
`DomainError` carrega `kind` semântico e `code` estável. O filter é o único ponto que conhece HTTP.
**Consequência:** assinaturas limpas (`Promise<Output>`, não `Promise<Result<Output, Error>>`); erro se propaga sem verificação manual a cada nível.
**Custo aceito:** o compilador não força tratamento — a disciplina fica no `kind` e no filter global.
**Regra de ouro:** exception para **falha**, nunca para fluxo normal. "Fatura não encontrada" é exception; "lista vazia" é lista vazia.

### D-03 — Repositório devolve agregado, com mapper explícito por agregado
`save()` recebe o agregado inteiro. Nada de `updateStatus(id, status)`.
**Consequência:** o modelo de persistência pode divergir livremente do modelo de domínio.
**Custo aceito:** um mapper por agregado, mantido à mão.

### D-04 — `application/` não importa `@nestjs/*` (reversível)
Casos de uso são classes puras, ligadas por `useFactory` no módulo.
**Ganho:** teste com `new` e fakes, sem `TestingModule`; o mesmo caso de uso serve worker de fila sem HTTP.
**Custo:** ~8 linhas de `useFactory` por caso de uso.
**Para reverter:** adicione `@Injectable()` ao caso de uso e troque o bloco por `SettleInvoiceUseCase` na lista de providers, mantendo `@Inject(TOKEN)` nos parâmetros. Decisão de equipe, não técnica.

### D-05 — Uma transação, um agregado
A fronteira transacional é o agregado. Precisou salvar dois agregados atomicamente? Ou a fronteira do agregado está errada, ou o caso certo é consistência eventual via evento.

### D-06 — Eventos publicados após o `save`, dentro da transação
Publicar antes do commit anuncia algo que pode não ter acontecido. Publisher in-process é o default; para integração entre serviços, troque a implementação de `DomainEventPublisher` por um outbox (grava o evento na mesma transação, worker despacha depois).

## 5. Enforcement automático

Regra que depende de revisão de PR morre em três sprints. Use `eslint-plugin-boundaries` ou `import/no-restricted-paths`:

```jsonc
// .eslintrc.json (trecho)
{
  "rules": {
    "import/no-restricted-paths": ["error", {
      "zones": [
        {
          "target": "./src/modules/*/domain",
          "from": "./src/modules/*/(application|infrastructure)",
          "message": "domain não pode importar application nem infrastructure."
        },
        {
          "target": "./src/modules/*/application",
          "from": "./src/modules/*/infrastructure",
          "message": "application não pode importar infrastructure."
        }
      ]
    }],
    "no-restricted-imports": ["error", {
      "patterns": [
        {
          "group": ["@nestjs/*", "@prisma/*", "class-validator", "class-transformer", "fastify"],
          "message": "Framework é proibido em domain/ e application/."
        }
      ]
    }]
  },
  "overrides": [
    {
      "files": ["src/**/infrastructure/**/*.ts", "src/main.ts", "src/**/*.module.ts"],
      "rules": { "no-restricted-imports": "off" }
    }
  ]
}
```

Regra adicional recomendada: proibir `.restore(` fora de `**/mappers/**` — evita que um caso de uso construa agregado sem passar pelas invariantes.

## 6. Antipadrões — rejeitar em revisão

| Sintoma | Diagnóstico | Correção |
|---|---|---|
| Caso de uso com `if (invoice.status === 'ISSUED')` | Regra vazou do agregado | Mova para um método do agregado |
| `Prisma.InvoiceWhereInput` na porta de repositório | ORM vazou para o domínio | Método específico na porta, ou Query Port |
| `@Injectable()` num Value Object | VO não é serviço | Remova; VO é criado por factory estática |
| `try/catch (DomainError)` no controller | Duplica o ExceptionFilter | Remova o try/catch |
| `invoice.props.status = 'SETTLED'` | Modelo anêmico disfarçado | Método `settle()` no agregado |
| Repositório retornando DTO | Confusão leitura/escrita | Repositório devolve agregado; DTO vem do Query Port |
| `jest.fn()` como repositório em teste de caso de uso | Teste acoplado à implementação | Use fake em memória |
| Duas rotas HTTP no mesmo controller chamando 3 casos de uso em sequência | Orquestração no controller | Crie um caso de uso que orquestra |
