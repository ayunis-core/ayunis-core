import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  BuiltInRecordingTemplateReadOnlyError,
  RecordingTemplateNotFoundError,
  UnexpectedRecordingTemplateError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { BUILT_IN_RECORDING_TEMPLATE_ID } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { DeleteRecordingTemplateCommand } from './delete-recording-template.command';

@Injectable()
export class DeleteRecordingTemplateUseCase {
  private readonly logger = new Logger(DeleteRecordingTemplateUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(command: DeleteRecordingTemplateCommand): Promise<void> {
    this.logger.log(
      { templateId: command.templateId },
      'Deleting recording template',
    );
    if (command.templateId === BUILT_IN_RECORDING_TEMPLATE_ID) {
      throw new BuiltInRecordingTemplateReadOnlyError();
    }
    const template = await this.repository.findById(command.templateId);
    if (!template) throw new RecordingTemplateNotFoundError(command.templateId);
    await this.access.requireWrite(template);
    await this.repository.delete(template);
  }
}
