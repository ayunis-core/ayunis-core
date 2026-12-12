import { ApiProperty } from '@nestjs/swagger';
import { CreditRateResponseDto } from './credit-rate-response.dto';

export class OrgCreditRateResponseDto {
  @ApiProperty({
    type: CreditRateResponseDto,
    nullable: true,
    description:
      'The credit rate of the organization; `null` when it has none and uses the global credits per euro.',
  })
  creditRate: CreditRateResponseDto | null;
}
