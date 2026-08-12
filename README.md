# nestjs-base-template

Template base para backends [NestJS](https://nestjs.com/) sobre [Fastify](https://fastify.dev/), organizado em arquitetura hexagonal (DDD). Sem regra de negócio: só a infraestrutura que todo serviço precisa.

## Requisitos

- Node.js — a versão usada no projeto está em `.nvmrc` (`nvm use` aplica). O `package.json` exige
  `>=22`.
- npm — a versão de referência está no campo `packageManager`.

## Instalação

```bash
npm install
```

## Execução

```bash
# desenvolvimento
npm run start

# desenvolvimento com watch
npm run start:dev

# produção (exige npm run build antes)
npm run build
npm run start:prod
```

## Rotas

| Rota                       | Descrição                                                                    |
| -------------------------- | ---------------------------------------------------------------------------- |
| `GET /`                    | Descritor do serviço: versão da API, versão da aplicação, situação e uptime. |
| `GET /health`              | Sonda de liveness.                                                           |
| `GET /api/v1`              | Interface do Swagger (sujeita a `SWAGGER_ENABLED`).                          |
| `GET /api/v1/openapi.json` | Documento OpenAPI (sujeito a `SWAGGER_ENABLED`).                             |

As rotas de negócio ficam sob o prefixo `/api` com versionamento por URI (`/api/v1/...`). As rotas
`/` e `/health` são neutras de versão e ficam **fora** do prefixo de propósito: quem as consome é a
infraestrutura (balanceadores, orquestradores, verificações de fumaça), que não deve acompanhar o
versionamento da API.

O título, a descrição e a versão exibidos no Swagger vêm dos campos `name`, `description` e
`version` do `package.json` — não há texto fixo no código.

## Variáveis de ambiente

Um arquivo `.env` na raiz do projeto é carregado automaticamente na inicialização. Use
`.env.example` como ponto de partida — ele está versionado e não contém segredos, enquanto `.env`
está no `.gitignore`.

Os valores são validados na inicialização: um valor inválido (por exemplo `PORT=abc`) interrompe a
aplicação antes que a porta seja aberta, em vez de falhar depois em tempo de execução.

| Variável          | Padrão | Descrição                                                                                                      |
| ----------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| `PORT`            | `3000` | Porta HTTP do servidor.                                                                                        |
| `NODE_ENV`        | —      | Em `production`, a documentação OpenAPI fica desativada por padrão e os logs saem em JSON puro.                |
| `SWAGGER_ENABLED` | —      | Liga/desliga a documentação OpenAPI, sobrepondo o padrão do ambiente.                                          |
| `LOG_LEVEL`       | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` ou `silent`. Um valor fora da lista impede a inicialização. |
| `CORS_ORIGINS`    | —      | Origens permitidas, separadas por vírgula. Vazio desativa o CORS por completo.                                 |

### `SWAGGER_ENABLED`

O documento OpenAPI descreve todos os endpoints e formatos de payload da API, por isso fica
**desativado por padrão em produção**. Fora de produção, fica ativo por padrão.

| Valor                                | Resultado                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------- |
| não definido (ou vazio)              | segue o ambiente: desativado se `NODE_ENV=production`, ativo caso contrário |
| `true` ou `1`                        | ativado, inclusive em produção                                              |
| `false`, `0` ou qualquer outro valor | desativado, inclusive fora de produção                                      |

A comparação ignora maiúsculas/minúsculas e espaços em volta. Qualquer valor não reconhecido
**desativa** a documentação — um erro de digitação nunca expõe o contrato da API por acidente.

Rotas afetadas: `GET /api/v1` (interface) e `GET /api/v1/openapi.json` (documento). As rotas
`GET /` e `GET /health` nunca são afetadas.

Para uma averiguação em produção:

```bash
# 1. habilitar e reiniciar o serviço
SWAGGER_ENABLED=true

# 2. consultar /api/v1

# 3. remover a variável e reiniciar novamente
```

O valor é lido apenas na inicialização, portanto qualquer alteração exige reinício. Enquanto a
documentação estiver ativa em produção, um aviso é registrado no log a cada inicialização.

## Segurança e resiliência

Configurado em `src/shared/infrastructure/bootstrap.ts`, o mesmo arquivo que a suíte e2e usa — o
que é afirmado aqui está coberto por teste.

- **Cabeçalhos de segurança** via `@fastify/helmet`. A política de CSP padrão é a estrita; as
  flexibilizações que o Swagger UI exige são aplicadas **apenas enquanto a documentação está
  sendo servida**, de modo que produção não as carrega.
- **CORS** desligado por padrão. Sem `CORS_ORIGINS` nenhum cabeçalho é emitido e o navegador
  bloqueia chamadas de outra origem — esquecer de configurar só pode ser restritivo demais, nunca
  permissivo demais.
- **Encerramento gracioso.** `enableShutdownHooks()` sozinho não basta: no fastify 5 tanto o padrão
  quanto `forceCloseConnections: 'idle'` destroem o socket de uma requisição ainda em execução. O
  projeto usa `forceCloseConnections: false`, com o qual uma requisição em voo termina normalmente
  enquanto novas conexões passam a receber 503.
- **Nada escapa sem resposta padronizada.** `AllExceptionsFilter` é o piso do tratamento de erros;
  `DomainExceptionFilter` continua respondendo pelos erros de negócio. Toda resposta de erro tem o
  mesmo envelope, com `correlationId`. A mensagem de um erro inesperado nunca é repassada ao
  cliente, porque pode conter uma consulta, um caminho ou uma credencial.

## Observabilidade

Logs estruturados em JSON puro na produção e legíveis fora dela. O logger é o do próprio Fastify;
o `nestjs-pino` entra apenas para que o `Logger` do Nest escreva na mesma instância.

**Por que não o middleware do `nestjs-pino`:** ele roda como middleware do Nest, e o Nest aplica o
prefixo global também às rotas de middleware. Como todos os controllers deste projeto ficam fora do
prefixo `/api`, o log de requisição cobria apenas rotas não encontradas e assets do Swagger. O ciclo
de vida do Fastify roda antes de qualquer prefixo e não tem como perder uma rota.

Uma linha por requisição, emitida num hook `onResponse`, com os campos que servem para investigar e
nada além disso:

```json
{
  "level": 30,
  "time": 1786376769646,
  "reqId": "05182e26-…",
  "req": { "method": "GET", "url": "/health", "remoteAddress": "127.0.0.1" },
  "res": { "statusCode": 200 },
  "responseTime": 11.8,
  "msg": "request completed"
}
```

Os serializadores padrão carregam todos os cabeçalhos da requisição **e** da resposta — cerca de
1,1 KB por linha neste serviço, em boa parte a string constante de CSP repetida. Os serializadores
enxutos acima ficam em ~280 bytes. Assets estáticos do Swagger não geram linha.

Cada requisição recebe um identificador de correlação. Se o cliente enviar `X-Request-Id` e o valor
for inerte (`[A-Za-z0-9_.:-]`, até 128 caracteres), ele é reaproveitado; caso contrário um UUID é
gerado. Um valor malformado é descartado de propósito — ele é ecoado em log e em corpo de erro, e
não pode servir para forjar uma linha de log.

O mesmo identificador aparece no campo `reqId` do log e no campo `correlationId` da resposta de
erro, o que permite ir de um ao outro. `Authorization`, `Cookie` e `Set-Cookie` são redigidos antes
de qualquer escrita.

`LOG_LEVEL=silent` desliga tudo, e um nível desligado no pino custa ~34 ns por chamada — é o botão
para usar se o volume de log virar problema, sem redeploy de código.

## Implantação

```bash
docker compose up -d --build
```

A imagem é multi-estágio sobre `node:22-alpine`: o estágio de build compila e roda
`npm prune --omit=dev`, e o estágio final carrega apenas `dist/`, as dependências de produção e o
`package.json`. O processo roda como o usuário `node`, e o `HEALTHCHECK` consulta `/health` usando o
`fetch` do próprio runtime — a imagem não precisa de `curl` nem de `wget`.

O `package.json` no diretório de trabalho **não é opcional**: `package-info.ts` lê nome, versão e
descrição dele em tempo de execução. Sem o arquivo o serviço se identifica como `api` / `0.0.0` e
nada registra erro.

### Exige um proxy reverso na frente

O `docker-compose.yml` publica a porta em `127.0.0.1:3000`, não em `0.0.0.0`. Isso é deliberado: a
aplicação roda com `trustProxy: true`, ou seja o endereço de origem que vai para o log vem do
cabeçalho `X-Forwarded-For`. Atrás de um proxy reverso isso está correto, porque o proxy sobrescreve
o cabeçalho. Com a porta exposta direto na internet, qualquer cliente forja o IP que aparece nos
seus registros.

Quem termina TLS é o proxy do host (Caddy, nginx, Traefik). Ele não faz parte deste repositório
porque depende de domínio e certificado.

### Encerramento

O compose usa `stop_grace_period: 30s`. O padrão do Docker são 10s entre `SIGTERM` e `SIGKILL`, e a
drenagem descrita acima precisa de folga maior que a requisição mais longa — senão a requisição em
voo é cortada do mesmo jeito. O `CMD` está na forma exec de propósito: na forma shell o `/bin/sh`
viraria PID 1 e não repassaria o `SIGTERM`.

### Log

O driver de log está limitado a `10m` por arquivo e 5 arquivos. Numa VPS nada rotaciona isso por
você, e um log de contêiner sem limite enche o disco.

## Usando este repositório como base de um projeto novo

O código não contém regra de negócio: `src/shared/domain/` são cinco classes base abstratas e
`src/modules/system/` é só infraestrutura. Para partir daqui, mude **cinco linhas**:

| Arquivo        | Campo                           |
| -------------- | ------------------------------- |
| `package.json` | `name`, `description`, `author` |
| `README.md`    | título e parágrafo de abertura  |

O título, a descrição e a versão do Swagger derivam do `package.json`, então renomear o pacote já
propaga — não há texto do projeto embutido em `src/`.

Depois: `npm install` (instala os hooks de git), copie `.env.example` para `.env` e ajuste.

O que **não** vem pronto e depende do projeto: persistência (as portas `TransactionManager` e
`DomainEventPublisher` existem como contrato, sem implementação), pipeline de CI, cliente HTTP de
saída e limitação de taxa.

## Arquitetura

O código segue DDD com arquitetura hexagonal. As dependências apontam sempre para dentro:

```
infrastructure  →  application  →  domain
```

- `src/shared/domain/` — o núcleo compartilhado: `Entity`, `AggregateRoot`, `ValueObject`,
  `DomainEvent` e `DomainError`. Sem framework, sem I/O.
- `src/shared/application/ports/` — as portas (`Clock`, `IdGenerator`, `TransactionManager`,
  `DomainEventPublisher`). Contratos que a camada de infraestrutura implementa.
- `src/shared/infrastructure/` — Nest, Fastify, configuração, filtros HTTP, e os adaptadores das
  portas em `adapters/`.
- `src/shared/shared.module.ts` — módulo global que liga `CLOCK` a `SystemClock` e `ID_GENERATOR` a
  `UuidIdGenerator`. `TransactionManager` e `DomainEventPublisher` ficam sem implementação de
  propósito: ambos dependem de um banco, e essa escolha é do projeto.
- `src/modules/<módulo>/` — cada módulo repete as três camadas internamente.

**As fronteiras são verificadas, não apenas documentadas**: `eslint.config.mjs` aplica
`no-restricted-imports` por camada, de modo que `domain/` não compila com um import de `@nestjs/*`
nem de `application/`/`infrastructure/`, e `application/` não importa `infrastructure/`. Uma
violação falha no `npm run lint`.

O guia completo de padrões e os templates estão em `.claude/skills/nestjs-ddd-hexagonal/`.

## Testes

```bash
# unitários
npm test

# end-to-end
npm run test:e2e

# cobertura
npm run test:cov
```

## Qualidade

```bash
# verificação completa: lint, testes, e2e e build
npm run verify

# ESLint (apenas verifica)
npm run lint

# ESLint corrigindo o que é corrigível
npm run lint:fix

# Prettier
npm run format
```

`npm run verify` é o portão único, e é o que um pipeline chamaria — em qualquer plataforma. Por isso
o `lint` apenas verifica e não corrige: um comando de verificação que reescreve arquivo em silêncio
pode passar despercebido. O hook de pre-commit não é afetado, porque o `lint-staged` roda o próprio
`eslint --fix`.

O projeto usa LF como fim de linha, aplicado pelo `.gitattributes` no versionamento e pelo
`.editorconfig` no editor.

## Commits

O projeto segue [Conventional Commits](https://www.conventionalcommits.org/), em **en-US** e no
imperativo:

```
tipo(escopo): mensagem
```

O **escopo é obrigatório** — é o domínio ou módulo tocado (`shared`, `config`, `logging`, `deps`,
`readme`…). O valor é livre de propósito: uma lista fixa teria de ser editada a cada módulo novo.

Tipos aceitos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `build`, `ci`, `perf`, `style`,
`revert`.

```bash
# aceito
feat(config): add LOG_LEVEL and CORS_ORIGINS

# recusado
adicionando variaveis de ambiente     # sem tipo nem escopo
feat: sem escopo                      # escopo é obrigatório
Feat(config): tipo em maiúscula       # tipo em minúsculas
feat(config): termina com ponto.      # sem ponto final
```

A regra vive em `commitlint.config.js` e é aplicada por `.githooks/commit-msg`. Um segundo hook,
`.githooks/pre-commit`, roda o ESLint sobre os arquivos `.ts` em stage antes de deixar o commit
passar.

Os hooks são instalados pelo `npm install`, através do script `prepare`, que aponta o
`core.hooksPath` para `.githooks/`. **Quem clonar o repositório e não rodar `npm install` fica sem
validação nenhuma.** Para instalar sem reinstalar dependências:

```bash
npm run prepare
```

`git commit --no-verify` continua pulando os dois hooks, para os casos em que a validação atrapalha
legitimamente.
