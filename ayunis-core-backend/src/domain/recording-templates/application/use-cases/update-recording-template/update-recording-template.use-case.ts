import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  RecordingTemplateNotFoundError,
  UnexpectedRecordingTemplateError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { assertEditableTemplate } from 'src/domain/recording-templates/domain/built-in-recording-template';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { UpdateRecordingTemplateCommand } from './update-recording-template.command';

@Injectable()
export class UpdateRecordingTemplateUseCase {
  private readonly logger = new Logger(UpdateRecordingTemplateUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  @Transactional()
  async execute(
    command: UpdateRecordingTemplateCommand,
  ): Promise<RecordingTemplate> {
    this.logger.log(
      { templateId: command.templateId },
      'Updating recording template',
    );
    assertEditableTemplate(command.templateId);
    // Saving a template deleted meanwhile would store it again.
    const template = await this.repository.findById(command.templateId, {
      lock: true,
    });
    if (!template) throw new RecordingTemplateNotFoundError(command.templateId);
    await this.access.requireWrite(template);
    template.update(command.name, command.instructions);
    return this.repository.save(template);
  }
}
