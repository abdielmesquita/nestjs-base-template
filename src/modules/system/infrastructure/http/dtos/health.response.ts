// CAMADA: infrastructure

import { ApiProperty } from '@nestjs/swagger';

/**
 * A class, not an interface: interfaces are erased at compile time, so Swagger
 * would have no runtime type to build a schema from.
 *
 * Descriptions are user-facing documentation and are written in pt-BR.
 */
export class HealthResponse {
  @ApiProperty({
    example: 'ok',
    enum: ['ok'],
    description: 'Situação do serviço.',
  })
  status: 'ok';

  @ApiProperty({
    example: 123.45,
    description: 'Tempo, em segundos, desde a inicialização do processo.',
  })
  uptime: number;
}
