import { Injectable } from '@nestjs/common';
import type { ReadableRecordingTemplate } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { BuiltInRecordingTemplate } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import {
  RecordingTemplateResponseOwnerType,
  type RecordingTemplateResponseDto,
} from 'src/domain/recording-templates/presenters/http/dtos/recording-template-response.dto';

@Injectable()
export class RecordingTemplateDtoMapper {
  toDto(template: ReadableRecordingTemplate): RecordingTemplateResponseDto {
    const content = {
      id: template.id,
      name: template.name,
      instructions: template.instructions,
    };
    if (template instanceof BuiltInRecordingTemplate) {
      return {
        ...content,
        ownerType: RecordingTemplateResponseOwnerType.BUILT_IN,
      };
    }
    if (template instanceof PersonalRecordingTemplate) {
      return {
        ...content,
        ownerType: RecordingTemplateResponseOwnerType.PERSONAL,
      };
    }
    if (template instanceof TeamRecordingTemplate) {
      return {
        ...content,
        ownerType: RecordingTemplateResponseOwnerType.TEAM,
        teamId: template.teamId,
      };
    }
    if (template instanceof OrgRecordingTemplate) {
      return { ...content, ownerType: RecordingTemplateResponseOwnerType.ORG };
    }
    return {
      ...content,
      ownerType: RecordingTemplateResponseOwnerType.WORKSPACE,
      workspaceId: template.workspaceId,
    };
  }
}
