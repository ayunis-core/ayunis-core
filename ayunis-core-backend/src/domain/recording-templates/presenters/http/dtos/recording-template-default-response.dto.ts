import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import { RecordingTemplateOwnerType } from './recording-template-owner.dto';
import { RecordingTemplateResponseDto } from './recording-template-response.dto';

export class RecordingTemplateDefaultResponseDto {
  @ApiProperty({
    enum: RecordingTemplateOwnerType,
    enumName: 'RecordingTemplateOwnerType',
  })
  ownerType: RecordingTemplateOwnerType;

  @ApiProperty({ type: 'string', format: 'uuid', required: false })
  workspaceId?: UUID;

  @ApiProperty({ type: 'string', format: 'uuid', required: false })
  teamId?: UUID;

  @ApiProperty({ type: RecordingTemplateResponseDto })
  template: RecordingTemplateResponseDto;
}

export class RecordingTemplateDefaultListResponseDto {
  @ApiProperty({
    type: [RecordingTemplateDefaultResponseDto],
    description:
      'Only owners with a stored default whose template the user can read',
  })
  data: RecordingTemplateDefaultResponseDto[];
}
