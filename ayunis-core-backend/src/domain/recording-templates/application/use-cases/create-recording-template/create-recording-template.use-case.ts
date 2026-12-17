import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { recordingTemplateOwnedBy } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { CreateRecordingTemplateCommand } from './create-recording-template.command';

@Injectable()
export class CreateRecordingTemplateUseCase {
  private readonly logger = new Logger(CreateRecordingTemplateUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly access: RecordingTemplateAccessService,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    command: CreateRecordingTemplateCommand,
  ): Promise<RecordingTemplate> {
    this.logger.log(
      { ownerType: command.owner.type },
      'Creating recording template',
    );
    const { userId, orgId } = getRequiredUserContext(this.context);
    const template = recordingTemplateOwnedBy(
      command.owner,
      { orgId, name: command.name, instructions: command.instructions },
      userId,
    );
    await this.access.requireCreate(template);
    return this.repository.save(template);
  }
}
