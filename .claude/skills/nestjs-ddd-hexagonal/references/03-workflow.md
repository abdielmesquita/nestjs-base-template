# Ordem de construção de um caso de uso

Sempre de dentro para fora. Ordem inversa (controller primeiro) produz domínio moldado pelo formato do JSON — que é exatamente o acoplamento que a arquitetura existe para evitar.

## Passo a passo

1. **Nomeie o caso de uso com um verbo do negócio.** `SettleInvoice`, não `UpdateInvoiceStatus`. Se o nome só descreve mutação de campo, você ainda não entendeu a regra.

2. **Domínio primeiro.**
   - Value Objects para os conceitos com invariante (`Money`, `InvoiceStatus`, `Cnpj`).
   - Método no agregado com a regra completa, incluindo as guardas.
   - Erros de domínio específicos, com `kind` correto.
   - Evento de domínio, se o fato interessa a outro contexto.
   - **Teste de domínio agora.** Ele deve passar sem que exista banco, controller ou módulo.

3. **Porta de repositório.** Só os métodos que este caso de uso precisa. Não antecipe.

4. **Caso de uso.** Command → Use Case → Output, seguindo a anatomia fixa dos 7 passos do template. Teste com fakes.

5. **Infra de persistência.** Modelo Prisma → mapper → adapter do repositório → teste de integração.

6. **Infra HTTP.** DTO com class-validator → controller → presenter.

7. **Fiação.** Registre porta→adapter e o `useFactory` do caso de uso no módulo do contexto.

## Ponto de decisão: novo bounded context ou novo caso de uso?

Crie um **novo módulo** quando:
- o mesmo termo significa coisas diferentes nos dois lados (`Cliente` para vendas ≠ `Cliente` para cobrança);
- os dois lados mudam por motivos diferentes e em ritmos diferentes;
- times distintos são donos.

Não crie módulo por entidade. `UserModule`, `AddressModule`, `PhoneModule` não são bounded contexts — são tabelas com decorator.

## Comunicação entre contextos

Ordem de preferência:
1. **Evento de domínio** (acoplamento mínimo, consistência eventual);
2. **Caso de uso exportado** e injetado no outro módulo, quando é necessário síncrono;
3. Nunca: repositório de outro contexto, ou `include` do Prisma atravessando tabelas de contextos diferentes.
