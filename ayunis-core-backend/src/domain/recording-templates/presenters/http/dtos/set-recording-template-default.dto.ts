import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import type { UUID } from 'crypto';
import { RecordingTemplateOwnerDto } from './recording-template-owner.dto';

export class SetRecordingTemplateDefaultDto extends RecordingTemplateOwnerDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description:
      'The template the owner’s meetings start with; 00000000-0000-0000-0000-000000000000 for the built-in template',
  })
  @IsUUID()
  templateId: UUID;
}
