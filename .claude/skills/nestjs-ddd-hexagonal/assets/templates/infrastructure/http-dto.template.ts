// src/modules/billing/infrastructure/http/dtos/settle-invoice.dto.ts
// TEMPLATE: DTO HTTP
// CAMADA: infrastructure — é o ÚNICO lugar onde class-validator aparece.

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsPositive, IsUUID } from 'class-validator';

/**
 * A DIVISÃO DE RESPONSABILIDADE QUE MAIS SE ERRA:
 *
 *   class-validator (aqui)  -> valida FORMATO. "É inteiro?", "É UUID?",
 *                              "O campo existe?". Falha = 400 Bad Request.
 *                              O cliente mandou lixo sintático.
 *
 *   Value Object / agregado -> valida REGRA DE NEGÓCIO. "Bate com o total?",
 *                              "Pode transicionar deste status?".
 *                              Falha = 409/422, via DomainError.
 *
 * `@IsPositive` aqui NÃO substitui a validação do `Money`: outro transporte
 * (fila, cron) monta o Command sem passar por este DTO. A validação de
 * formato é conveniência de borda; a invariante real mora no domínio.
 * Duplicação aparente, propósitos distintos.
 *
 * `@Type(() => Number)` é obrigatório: o corpo HTTP chega como string.
 * NÃO ligue `enableImplicitConversion` global — ela converte "abc" em NaN
 * silenciosamente e transforma qualquer coisa em Boolean true.
 */
export class SettleInvoiceParamsDto {
  @IsUUID('4', { message: 'invoiceId deve ser um UUID v4.' })
  invoiceId!: string;
}

export class SettleInvoiceBodyDto {
  @Type(() => Number)
  @IsInt({ message: 'amountInCents deve ser um inteiro (centavos).' })
  @IsPositive({ message: 'amountInCents deve ser maior que zero.' })
  amountInCents!: number;

  @IsIn(['BRL', 'USD', 'EUR'], { message: 'currency deve ser BRL, USD ou EUR.' })
  currency!: string;
}
