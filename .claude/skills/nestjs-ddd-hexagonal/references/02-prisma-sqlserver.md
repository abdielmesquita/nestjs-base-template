# Prisma + MS SQL Server — restrições reais do conector

Estas não são preferências. São limitações do conector `sqlserver` que **mudam o desenho do domínio**. Consulte antes de modelar qualquer agregado.

## 1. Prisma 7 mudou a fiação da conexão

- O acesso passa por **driver adapter**: `@prisma/adapter-mssql` (embrulha o driver `mssql`).
- A URL **saiu do `datasource` do schema** e foi para `prisma.config.ts`.
- **Defaults de pool mudaram** (herdados do driver `mssql`): timeout de conexão `15s` (era `5s`), idle timeout `30s` (era `300s`).
  → Idle de 30s derruba conexão ociosa rápido. Em API com tráfego irregular, fixe `pool.min > 0` para não pagar handshake TLS a cada rajada.
- Credencial com `: \ = ; / [ ] { }` precisa ir entre chaves na URL: `password={P@ss;word}`.

## 2. Sem `enum` no schema

SQL Server não tem tipo `ENUM`; o conector não suporta a diretiva. A coluna vira `NVARCHAR`.

**Impacto no domínio:** sem o VO, qualquer string entra no banco. É por isso que `InvoiceStatus` existe como Value Object com máquina de transição — ele é o substituto do enum, e ganha as transições legais de brinde.
**No mapper:** `InvoiceStatus.create(row.status)` lança `DomainError` se o banco tiver lixo. Falha alta e clara, não silenciosa.

## 3. Sem `Json` nativo

O tipo `Json` do Prisma **não é suportado** no SQL Server.

**Saída:** coluna `NVarChar(Max)` + serialização explícita no mapper. Se precisar consultar dentro do documento, use `JSON_VALUE()` via `$queryRaw` no Query Adapter — nunca no repositório do agregado.

## 4. `mode: 'insensitive'` não existe

Insensibilidade a maiúsculas é decidida pelo **collation da coluna**, não pela query. Collations `*_CI_*` (padrão em instalações pt-BR / `SQL_Latin1_General_CP1_CI_AS`) já são case-insensitive.

**Armadilha:** se a coluna tiver collation `CS` (case-sensitive), a busca vira sensível e nenhuma opção do Prisma corrige. Verifique:

```sql
SELECT name, collation_name FROM sys.columns
WHERE object_id = OBJECT_ID('invoices') AND collation_name IS NOT NULL;
```

## 5. `skipDuplicates` não é suportado em `createMany`

Confirmado na documentação: a opção não existe para MongoDB, SQL Server e SQLite.

**Impacto:** a estratégia de `save` do repositório (`deleteMany` + `createMany`) funciona porque apagamos antes. Para upsert em lote de verdade, use `MERGE` via `$executeRaw` ou um loop de `upsert` dentro da transação — e meça, porque loop de upsert em lote grande é lento.

## 6. Múltiplos caminhos de cascade são rejeitados

SQL Server proíbe mais de um caminho de `CASCADE`/`SET NULL` entre as mesmas tabelas. Com referências cíclicas ou diamante, a migration falha na validação.

**Regra:** use `onDelete: NoAction, onUpdate: NoAction` e apague as filhas **explicitamente no repositório**, dentro da transação do agregado. É mais verboso e é o único caminho previsível.

## 7. `UNIQUE` aceita apenas um `NULL`

Ao contrário do PostgreSQL, SQL Server permite **um único** `NULL` numa constraint `UNIQUE`.

**Impacto:** "número de documento único quando informado" quebra no segundo registro sem documento.
**Saída:** índice filtrado (`WHERE col IS NOT NULL`) via SQL bruto na migration. Atenção: índice filtrado **não pode ser alvo de chave estrangeira**.

## 8. `DECIMAL` — o default é ruim para dinheiro

O default do Prisma para `Decimal` é `DECIMAL(32,16)`. Para valor monetário isso desperdiça espaço e prejudica índice.

**Padrão deste template:** `@db.Decimal(19, 4)` na coluna; **centavos inteiros** no domínio (`Money`); conversão no mapper. `Prisma.Decimal` **nunca** cruza para a camada de domínio — é tipo de infraestrutura.

## 9. `$queryRaw` com colunas `VARCHAR`

Parâmetros `String` em raw query são enviados como `NVARCHAR`. Comparar `NVARCHAR` com coluna `VARCHAR(N)` causa **conversão implícita** e o otimizador descarta o índice (index scan em vez de seek).

```ts
// ❌ scan
await prisma.$queryRaw`SELECT * FROM users WHERE name = ${name}`;
// ✅ seek
await prisma.$queryRaw`SELECT * FROM users WHERE name = CAST(${name} AS VARCHAR(40))`;
```

Prefira colunas `NVarChar` no schema para evitar o problema na origem.

## 10. Isolamento e bloqueio

O default do SQL Server é `READ COMMITTED` com **bloqueio pessimista**: leitor bloqueia escritor e vice-versa. Sob concorrência, isso vira timeout antes de virar erro de dados.

```sql
ALTER DATABASE [seu_banco] SET READ_COMMITTED_SNAPSHOT ON;
```

Ativa versionamento de linha: leitura passa a não bloquear escrita, mantendo a semântica de `READ COMMITTED`. **Requer janela sem conexões ativas** — planeje a manutenção.

Para proteger invariante entre agregados concorrentes, use **controle otimista** (coluna `version` incrementada no `update` com `where: { id, version }`, lançando `DomainError` de conflito quando `count === 0`), não isolamento mais alto. `SERIALIZABLE` no SQL Server escala mal.

## 11. Migrations — cuidados

- **Schema:** SQL Server não tem `SET search_path`. Garanta `schema=dbo` na connection string, igual à produção.
- **Operações destrutivas:** adicionar/remover `autoincrement()` e remover todas as colunas de uma tabela exigem **recriação da tabela**. Revise o SQL gerado antes de aplicar em produção.
- **`sp_bindefault` não é suportado.** Use default por coluna.

## 12. Checklist antes de subir um agregado novo

- [ ] Nenhum `enum` no `schema.prisma`
- [ ] Nenhum campo `Json`
- [ ] Valor monetário como `@db.Decimal(19,4)` + `Money` em centavos no domínio
- [ ] FKs de entidade filha com `onDelete: NoAction` e delete explícito no repositório
- [ ] `UNIQUE` sobre coluna nullable substituído por índice filtrado
- [ ] Índices cobrindo os filtros do Query Adapter
- [ ] `READ_COMMITTED_SNAPSHOT` ativo no ambiente
- [ ] `$transaction` com `timeout` explícito no `TransactionManager`
