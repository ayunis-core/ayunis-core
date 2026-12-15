import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  RecordingTemplateListScopeDto,
  RecordingTemplateOwnerType,
} from './recording-template-owner.dto';

const SCOPE_TYPES = [
  RecordingTemplateOwnerType.PERSONAL,
  RecordingTemplateOwnerType.WORKSPACE,
];

export class RecordingTemplateDefaultScopeDto extends RecordingTemplateListScopeDto {
  @ApiProperty({
    enum: SCOPE_TYPES,
    description:
      'personal lists the defaults of the user, their teams and organization; workspace those of the workspace and the organization',
  })
  @IsIn(SCOPE_TYPES)
  declare ownerType:
    RecordingTemplateOwnerType.PERSONAL | RecordingTemplateOwnerType.WORKSPACE;
}
