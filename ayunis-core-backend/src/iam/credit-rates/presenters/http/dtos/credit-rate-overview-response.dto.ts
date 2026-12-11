import { ApiProperty } from '@nestjs/swagger';
import { CreditRateResponseDto } from './credit-rate-response.dto';

export class CreditRateOverviewResponseDto extends CreditRateResponseDto {
  @ApiProperty({
    description: 'Number of organizations that have the credit rate.',
    example: 3,
  })
  orgCount: number;
}
