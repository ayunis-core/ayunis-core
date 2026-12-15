import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { recordingTemplateDefaultOwner } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateDefaultRepository } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateDefaultAccessService } from 'src/domain/recording-templates/application/services/recording-template-default-access.service';
import { ClearRecordingTemplateDefaultCommand } from './clear-recording-template-default.command';

/** The owner's meetings then start with the organization's default. */
@Injectable()
export class ClearRecordingTemplateDefaultUseCase {
  private readonly logger = new Logger(
    ClearRecordingTemplateDefaultUseCase.name,
  );

  constructor(
    private readonly defaults: RecordingTemplateDefaultRepository,
    private readonly access: RecordingTemplateDefaultAccessService,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(command: ClearRecordingTemplateDefaultCommand): Promise<void> {
    this.logger.log(
      { ownerType: command.owner.type },
      'Clearing recording template default',
    );
    const user = getRequiredUserContext(this.context);
    const owner = recordingTemplateDefaultOwner(command.owner, user);
    await this.access.requireOwnerWrite(owner);
    await this.defaults.delete(owner);
  }
}
