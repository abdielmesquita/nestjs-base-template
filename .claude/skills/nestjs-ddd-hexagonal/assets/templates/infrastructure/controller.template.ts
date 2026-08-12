// src/modules/billing/infrastructure/http/controllers/invoice.controller.ts
// TEMPLATE: Controller (Fastify)
// CAMADA: infrastructure

import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query } from '@nestjs/common';
import { SettleInvoiceUseCase } from '../../../application/use-cases/settle-invoice/settle-invoice.use-case';
import { SettleInvoiceCommand } from '../../../application/use-cases/settle-invoice/settle-invoice.command';
import { INVOICE_QUERY, InvoiceQuery } from '../../../application/ports/invoice-query.port';
import { SettleInvoiceBodyDto, SettleInvoiceParamsDto } from '../dtos/settle-invoice.dto';
import { ListInvoicesQueryDto } from '../dtos/list-invoices.dto';
import { InvoicePresenter } from '../presenters/invoice.presenter';

/**
 * O CONTROLLER TEM EXATAMENTE 4 RESPONSABILIDADES. Nada além disso:
 *   1. declarar rota e status HTTP;
 *   2. converter DTO validado em Command;
 *   3. chamar UM caso de uso;
 *   4. passar o Output pelo presenter.
 *
 * PROIBIDO no controller: `if` de negócio, try/catch de DomainError
 * (o ExceptionFilter global cuida), acesso a repositório, acesso ao Prisma,
 * orquestração de dois casos de uso (isso é um terceiro caso de uso).
 *
 * FASTIFY: não injete `@Res()` — isso desliga o pipeline de interceptors e
 * filters do Nest e você perde o tratamento de erro padronizado. Retorne o
 * objeto e deixe o serializer do Fastify trabalhar.
 *
 * ESCRITA passa pelo caso de uso; LEITURA vai direto ao Query Port. Não é
 * inconsistência — é a separação leitura/escrita deliberada. Leitura não tem
 * regra de negócio a proteger, então não precisa atravessar o agregado.
 */
@Controller({ path: 'invoices', version: '1' })
export class InvoiceController {
  constructor(
    private readonly settleInvoice: SettleInvoiceUseCase,
    @Inject(INVOICE_QUERY) private readonly invoiceQuery: InvoiceQuery,
  ) {}

  @Post(':invoiceId/settlement')
  @HttpCode(HttpStatus.OK)
  async settle(
    @Param() params: SettleInvoiceParamsDto,
    @Body() body: SettleInvoiceBodyDto,
    // Em produção, `requestedBy` vem do guard de autenticação, não do corpo.
  ) {
    const command = new SettleInvoiceCommand(
      params.invoiceId,
      body.amountInCents,
      body.currency,
      'system', // substituir por request.user.id
    );

    const output = await this.settleInvoice.execute(command);
    return InvoicePresenter.settled(output);
  }

  @Get()
  async list(@Query() query: ListInvoicesQueryDto) {
    return this.invoiceQuery.list({
      customerId: query.customerId,
      status: query.status,
      page: query.page,
      pageSize: query.pageSize,
    });
  }
}
