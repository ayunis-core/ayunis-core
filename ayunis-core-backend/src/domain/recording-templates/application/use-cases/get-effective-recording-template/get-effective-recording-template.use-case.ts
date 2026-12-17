import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  recordingTemplateDefaultOwner,
  type ReadableRecordingTemplate,
} from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateDefaultRepository } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { RecordingTemplateDefaultAccessService } from 'src/domain/recording-templates/application/services/recording-template-default-access.service';
import { effectiveRecordingTemplate } from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { GetEffectiveRecordingTemplateQuery } from './get-effective-recording-template.query';

/**
 * The template a new meeting of the owner starts with for the current user:
 * the owner's default if the user can read it, else the organization's, else
 * the built-in template.
 */
@Injectable()
export class GetEffectiveRecordingTemplateUseCase {
  private readonly logger = new Logger(
    GetEffectiveRecordingTemplateUseCase.name,
  );

  constructor(
    private readonly defaults: RecordingTemplateDefaultRepository,
    private readonly access: RecordingTemplateDefaultAccessService,
    private readonly listReadableOwners: ListReadableCollectiveOwnersUseCase,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    query: GetEffectiveRecordingTemplateQuery,
  ): Promise<ReadableRecordingTemplate> {
    this.logger.log(
      { ownerType: query.owner.type },
      'Resolving the effective recording template',
    );
    const user = getRequiredUserContext(this.context);
    const owner = recordingTemplateDefaultOwner(query.owner, user);
    await this.access.requireOwnerRead(owner);
    const { teamIds } = await this.listReadableOwners.execute();
    const defaults = await this.defaults.findForOwners(
      [owner, { type: 'org', orgId: user.orgId }],
      {
        userId: user.userId,
        orgId: user.orgId,
        teamIds,
        workspaceIds: owner.type === 'workspace' ? [owner.workspaceId] : [],
      },
    );
    return effectiveRecordingTemplate(owner, user.orgId, defaults);
  }
}
