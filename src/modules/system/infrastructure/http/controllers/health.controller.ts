// CAMADA: infrastructure

import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthResponse } from '../dtos/health.response';

/**
 * Liveness probe. Deliberately VERSION_NEUTRAL and excluded from the global
 * prefix: the API is namespaced under /api/v1, but orchestrators and load
 * balancers probe a fixed path and must not be coupled to the API version.
 *
 * This module has no domain/ or application/ layer on purpose — a liveness
 * check carries no business rule, so there is nothing to model.
 */
@ApiTags('Sistema')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  @Get()
  @ApiOperation({
    summary: 'Verificação de disponibilidade',
    description:
      'Sonda de liveness usada por orquestradores e balanceadores de carga.',
  })
  @ApiOkResponse({
    type: HealthResponse,
    description: 'Serviço em execução.',
  })
  check(): HealthResponse {
    return { status: 'ok', uptime: process.uptime() };
  }
}
