import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import type { UUID } from 'crypto';

export class CompleteRecordingUploadDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description:
      'The template the first minutes are generated from, as chosen when the upload was created; 00000000-0000-0000-0000-000000000000 for the built-in template',
  })
  @IsUUID()
  templateId: UUID;
}
