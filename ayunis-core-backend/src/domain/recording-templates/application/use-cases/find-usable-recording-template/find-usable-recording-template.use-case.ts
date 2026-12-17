import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ReadableRecordingTemplate } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  RecordingTemplateNotFoundError,
  RecordingTemplateNotUsableError,
  UnexpectedRecordingTemplateError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import { FindUsableRecordingTemplateQuery } from './find-usable-recording-template.query';

/**
 * The template a meeting's minutes may be generated from: any template the
 * user can read, a workspace template only for meetings of that workspace.
 * Unless asked not to, the template stays locked until the ambient
 * transaction ends, so it is not deleted before minutes referencing it are
 * stored.
 */
@Injectable()
export class FindUsableRecordingTemplateUseCase {
  private readonly logger = new Logger(FindUsableRecordingTemplateUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    query: FindUsableRecordingTemplateQuery,
  ): Promise<ReadableRecordingTemplate> {
    const { templateId, recordingWorkspaceId, lock } = query;
    this.logger.log(
      { templateId, recordingWorkspaceId },
      'Finding usable recording template',
    );
    if (templateId === BUILT_IN_RECORDING_TEMPLATE_ID) {
      return BUILT_IN_RECORDING_TEMPLATE;
    }
    const template = await this.repository.findById(templateId, { lock });
    if (!template) throw new RecordingTemplateNotFoundError(templateId);
    await this.access.requireRead(template);
    if (
      template instanceof WorkspaceRecordingTemplate &&
      template.workspaceId !== recordingWorkspaceId
    ) {
      throw new RecordingTemplateNotUsableError(templateId);
    }
    return template;
  }
}
