import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, ValidateIf } from 'class-validator';
import type { UUID } from 'crypto';

export class SetOrgCreditRateDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'The credit rate to assign, or `null` for none (the organization then uses the global credits per euro).',
  })
  // Required: only an explicit null removes the credit rate.
  @ValidateIf((dto: SetOrgCreditRateDto) => dto.creditRateId !== null)
  @IsUUID()
  creditRateId: UUID | null;
}
