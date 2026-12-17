import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FindUsableRecordingTemplateQuery } from 'src/domain/recording-templates/application/use-cases/find-usable-recording-template/find-usable-recording-template.query';
import { FindUsableRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/find-usable-recording-template/find-usable-recording-template.use-case';
import { BuiltInRecordingTemplate } from 'src/domain/recording-templates/domain/built-in-recording-template';
import type { Recording } from 'src/domain/recordings/domain/recording';
import type { CopiedRecordingTemplate } from 'src/domain/recordings/domain/recording-summary.entity';
import { WorkspaceRecording } from 'src/domain/recordings/domain/workspace-recording.entity';

/**
 * The template a recording's minutes are generated from, shared by the
 * minutes requested with the audio and those added later: any template the
 * user can read, a workspace template only for that workspace's recordings.
 */
@Injectable()
export class RecordingSummaryTemplateService {
  constructor(
    private readonly findUsableTemplate: FindUsableRecordingTemplateUseCase,
  ) {}

  /**
   * The copy the minutes keep of the template, null for the built-in one.
   * With `lock`, the template stays locked until the ambient transaction
   * ends, so it can be neither changed after it was copied nor deleted
   * before the minutes reference it.
   */
  async usableCopy(
    recording: Recording,
    templateId: UUID,
    options: { lock: boolean },
  ): Promise<CopiedRecordingTemplate | null> {
    const template = await this.findUsableTemplate.execute(
      new FindUsableRecordingTemplateQuery(
        templateId,
        recording instanceof WorkspaceRecording ? recording.workspaceId : null,
        options,
      ),
    );
    if (template instanceof BuiltInRecordingTemplate) return null;
    return {
      templateId: template.id,
      name: template.name,
      instructions: template.instructions,
    };
  }
}
