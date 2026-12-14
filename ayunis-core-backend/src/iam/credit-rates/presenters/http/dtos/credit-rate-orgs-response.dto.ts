import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { PaginationDto } from 'src/common/pagination';

export class CreditRateOrgResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: UUID;

  @ApiProperty({ example: 'Gemeinde Musterstadt' })
  name: string;
}

export class CreditRateOrgsResponseDto {
  @ApiProperty({
    description: 'Organizations with the credit rate, ordered by name',
    type: [CreditRateOrgResponseDto],
  })
  data: CreditRateOrgResponseDto[];

  @ApiProperty({ type: PaginationDto })
  pagination: PaginationDto;
}
