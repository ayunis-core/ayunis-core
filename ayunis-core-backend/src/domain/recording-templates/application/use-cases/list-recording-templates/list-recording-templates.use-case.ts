import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { ReadableRecordingTemplate } from 'src/domain/recording-templates/application/models/recording-template-owner.model';
import { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import { BUILT_IN_RECORDING_TEMPLATE } from 'src/domain/recording-templates/domain/built-in-recording-template';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { ListRecordingTemplatesQuery } from './list-recording-templates.query';

/**
 * The personal scope lists the built-in template first, then the user's own
 * templates and those of their teams and organization; the workspace scope
 * only the templates of one workspace.
 */
@Injectable()
export class ListRecordingTemplatesUseCase {
  private readonly logger = new Logger(ListRecordingTemplatesUseCase.name);

  constructor(
    private readonly repository: RecordingTemplateRepository,
    private readonly listReadableOwners: ListReadableCollectiveOwnersUseCase,
    private readonly workspaceRead: AssertWorkspaceReadAccessUseCase,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    query: ListRecordingTemplatesQuery,
  ): Promise<ReadableRecordingTemplate[]> {
    this.logger.log({ scope: query.scope.type }, 'Listing recording templates');
    const { userId } = getRequiredUserContext(this.context);
    if (query.scope.type === 'workspace') {
      await this.workspaceRead.execute({
        workspaceId: query.scope.workspaceId,
      });
      return this.repository.findAllByWorkspaceId(query.scope.workspaceId);
    }
    const owners = await this.listReadableOwners.execute();
    return [
      BUILT_IN_RECORDING_TEMPLATE,
      ...(await this.repository.findAllReadable(userId, owners)),
    ];
  }
}
