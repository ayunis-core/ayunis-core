import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn } from 'class-validator';
import type { UUID } from 'crypto';
import { IsIdForOwnerType } from 'src/common/validators/is-id-for-owner-type.validator';
import type {
  RecordingTemplateListScope,
  RecordingTemplateOwner,
} from 'src/domain/recording-templates/application/models/recording-template-owner.model';

export enum RecordingTemplateOwnerType {
  PERSONAL = 'personal',
  WORKSPACE = 'workspace',
  TEAM = 'team',
  ORG = 'org',
}

const LIST_SCOPE_TYPES = [
  RecordingTemplateOwnerType.PERSONAL,
  RecordingTemplateOwnerType.WORKSPACE,
];

export class RecordingTemplateListScopeDto {
  @ApiProperty({
    enum: LIST_SCOPE_TYPES,
    description:
      'personal lists the built-in template, the own templates and those of the user’s teams and organization',
  })
  @IsIn(LIST_SCOPE_TYPES)
  ownerType:
    RecordingTemplateOwnerType.PERSONAL | RecordingTemplateOwnerType.WORKSPACE;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @IsIdForOwnerType(RecordingTemplateOwnerType.WORKSPACE)
  workspaceId?: UUID;
}

export abstract class RecordingTemplateOwnerDto {
  @ApiProperty({
    enum: RecordingTemplateOwnerType,
    enumName: 'RecordingTemplateOwnerType',
  })
  @IsEnum(RecordingTemplateOwnerType)
  ownerType: RecordingTemplateOwnerType;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @IsIdForOwnerType(RecordingTemplateOwnerType.WORKSPACE)
  workspaceId?: UUID;

  @ApiPropertyOptional({ type: 'string', format: 'uuid' })
  @IsIdForOwnerType(RecordingTemplateOwnerType.TEAM)
  teamId?: UUID;
}

export function toRecordingTemplateListScope(
  dto: RecordingTemplateListScopeDto,
): RecordingTemplateListScope {
  return dto.ownerType === RecordingTemplateOwnerType.WORKSPACE
    ? { type: 'workspace', workspaceId: dto.workspaceId! }
    : { type: 'personal' };
}

export function toRecordingTemplateOwner(
  dto: RecordingTemplateOwnerDto,
): RecordingTemplateOwner {
  switch (dto.ownerType) {
    case RecordingTemplateOwnerType.WORKSPACE:
      return { type: 'workspace', workspaceId: dto.workspaceId! };
    case RecordingTemplateOwnerType.TEAM:
      return { type: 'team', teamId: dto.teamId! };
    case RecordingTemplateOwnerType.ORG:
      return { type: 'org' };
    case RecordingTemplateOwnerType.PERSONAL:
      return { type: 'personal' };
  }
}
