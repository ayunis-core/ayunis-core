import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ReadableRecordingTemplate } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  RecordingTemplateNotFoundError,
  UnexpectedRecordingTemplateError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import { FindRecordingTemplateQuery } from './find-recording-template.query';

@Injectable()
export class FindRecordingTemplateUseCase {
  private readonly logger = new Logger(FindRecordingTemplateUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    query: FindRecordingTemplateQuery,
  ): Promise<ReadableRecordingTemplate> {
    this.logger.log({ templateId: query.id }, 'Finding recording template');
    if (query.id === BUILT_IN_RECORDING_TEMPLATE_ID) {
      return BUILT_IN_RECORDING_TEMPLATE;
    }
    const template = await this.repository.findById(query.id);
    if (!template) throw new RecordingTemplateNotFoundError(query.id);
    await this.access.requireRead(template);
    return template;
  }
}
