import { Injectable } from '@nestjs/common';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { CreditRateResponseDto } from 'src/iam/credit-rates/presenters/http/dtos/credit-rate-response.dto';

@Injectable()
export class CreditRateDtoMapper {
  toDto(creditRate: CreditRate): CreditRateResponseDto {
    return {
      id: creditRate.id,
      name: creditRate.name,
      creditsPerEuro: creditRate.creditsPerEuro,
    };
  }
}
