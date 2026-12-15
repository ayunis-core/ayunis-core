import { Injectable } from '@nestjs/common';
import type { ResolvedRecordingTemplateDefault } from 'src/domain/recording-templates/domain/recording-template-default.entity';
import type { RecordingTemplateDefaultResponseDto } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-default-response.dto';
import { RecordingTemplateOwnerType } from 'src/domain/recording-templates/presenters/http/dtos/recording-template-owner.dto';
import { RecordingTemplateDtoMapper } from './recording-template-dto.mapper';

@Injectable()
export class RecordingTemplateDefaultDtoMapper {
  constructor(private readonly templateMapper: RecordingTemplateDtoMapper) {}

  toDto({
    owner,
    template,
  }: ResolvedRecordingTemplateDefault): RecordingTemplateDefaultResponseDto {
    const dto = { template: this.templateMapper.toDto(template) };
    switch (owner.type) {
      case 'personal':
        return { ...dto, ownerType: RecordingTemplateOwnerType.PERSONAL };
      case 'workspace':
        return {
          ...dto,
          ownerType: RecordingTemplateOwnerType.WORKSPACE,
          workspaceId: owner.workspaceId,
        };
      case 'team':
        return {
          ...dto,
          ownerType: RecordingTemplateOwnerType.TEAM,
          teamId: owner.teamId,
        };
      case 'org':
        return { ...dto, ownerType: RecordingTemplateOwnerType.ORG };
    }
  }
}
