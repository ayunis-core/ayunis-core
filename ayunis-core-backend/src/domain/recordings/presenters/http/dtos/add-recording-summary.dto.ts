import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import type { UUID } from 'crypto';

export class AddRecordingSummaryDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description:
      'The template the minutes are generated from; 00000000-0000-0000-0000-000000000000 for the built-in template',
  })
  @IsUUID()
  templateId: UUID;
}
