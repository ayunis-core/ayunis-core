import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import type { UUID } from 'crypto';
import { CreateSourceUploadDto } from 'src/domain/sources/presenters/http/dtos/create-source-upload.dto';

export class CreateRecordingUploadDto extends CreateSourceUploadDto {
  @ApiProperty({
    type: 'string',
    format: 'uuid',
    description:
      'The template the first minutes are generated from; 00000000-0000-0000-0000-000000000000 for the built-in template',
  })
  @IsUUID()
  templateId: UUID;
}
