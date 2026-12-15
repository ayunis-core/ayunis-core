import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  recordingTemplateDefaultOwner,
  type ReadableRecordingTemplate,
} from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateDefaultRepository } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  RecordingTemplateNotAllowedAsDefaultError,
  RecordingTemplateNotFoundError,
  UnexpectedRecordingTemplateError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { RecordingTemplateDefaultAccessService } from 'src/domain/recording-templates/application/services/recording-template-default-access.service';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import {
  isAllowedAsDefault,
  RecordingTemplateDefault,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { SetRecordingTemplateDefaultCommand } from './set-recording-template-default.command';

@Injectable()
export class SetRecordingTemplateDefaultUseCase {
  private readonly logger = new Logger(SetRecordingTemplateDefaultUseCase.name);

  constructor(
    private readonly defaults: RecordingTemplateDefaultRepository,
    private readonly templates: RecordingTemplateRepository,
    private readonly defaultAccess: RecordingTemplateDefaultAccessService,
    private readonly templateAccess: RecordingTemplateAccessService,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  @Transactional()
  async execute(command: SetRecordingTemplateDefaultCommand): Promise<void> {
    this.logger.log(
      { ownerType: command.owner.type, templateId: command.templateId },
      'Setting recording template default',
    );
    const user = getRequiredUserContext(this.context);
    const templateDefault = new RecordingTemplateDefault({
      orgId: user.orgId,
      owner: recordingTemplateDefaultOwner(command.owner, user),
      templateId: command.templateId,
    });
    await this.defaultAccess.requireOwnerWrite(templateDefault.owner);
    const template = await this.readableTemplate(command.templateId);
    if (!isAllowedAsDefault(templateDefault.owner, template)) {
      throw new RecordingTemplateNotAllowedAsDefaultError(
        command.templateId,
        command.owner.type,
      );
    }
    await this.defaults.save(templateDefault);
  }

  private async readableTemplate(
    templateId: UUID,
  ): Promise<ReadableRecordingTemplate> {
    if (templateId === BUILT_IN_RECORDING_TEMPLATE_ID) {
      return BUILT_IN_RECORDING_TEMPLATE;
    }
    // The lock holds off a concurrent deletion until the default is stored,
    // so the deletion's cascade removes it rather than the insert failing.
    const template = await this.templates.findById(templateId, { lock: true });
    if (!template) throw new RecordingTemplateNotFoundError(templateId);
    await this.templateAccess.requireRead(template);
    return template;
  }
}
