import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';

export class CreditRateResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: UUID;

  @ApiProperty({ example: 'Municipal discount' })
  name: string;

  @ApiProperty({ description: 'Credits per euro of cost.', example: 1000 })
  creditsPerEuro: number;

  @ApiProperty({
    description: 'Whether new organizations get this credit rate.',
    example: false,
  })
  isDefault: boolean;
}
