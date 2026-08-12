// CAMADA: infrastructure

import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_VERSION } from '../../../../../shared/infrastructure/http/api-version';
import { PKG } from '../../../../../shared/infrastructure/package-info';
import { SystemInfoResponse } from '../dtos/system-info.response';

/**
 * Service descriptor at the root path.
 *
 * VERSION_NEUTRAL and excluded from the global prefix on purpose: URI
 * versioning plus the /api prefix would otherwise move this to /api/v1,
 * leaving / returning 404 — the gap this endpoint exists to fill.
 */
@ApiTags('Sistema')
@Controller({ path: '', version: VERSION_NEUTRAL })
export class SystemInfoController {
  @Get()
  @ApiOperation({
    summary: 'Descritor do serviço',
    description:
      'Retorna a versão da API, a versão da aplicação e a situação do serviço.',
  })
  @ApiOkResponse({
    type: SystemInfoResponse,
    description: 'Informações do serviço retornadas com sucesso.',
  })
  info(): SystemInfoResponse {
    return {
      version: API_VERSION,
      appVersion: PKG.version,
      health: 'ok',
      uptime: process.uptime(),
    };
  }
}
