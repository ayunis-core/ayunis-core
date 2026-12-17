import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingTemplateDefaultRepository } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import { UnexpectedRecordingTemplateError } from 'src/domain/recording-templates/application/recording-templates.errors';
import type { ResolvedRecordingTemplateDefault } from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { AssertWorkspaceReadAccessUseCase } from 'src/domain/workspaces/application/use-cases/assert-workspace-read-access/assert-workspace-read-access.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { ListRecordingTemplateDefaultsQuery } from './list-recording-template-defaults.query';

/**
 * The stored defaults the user can read. The personal scope covers the user,
 * their teams and the organization; the workspace scope one workspace and the
 * organization, whose default applies where the workspace has none.
 */
@Injectable()
export class ListRecordingTemplateDefaultsUseCase {
  private readonly logger = new Logger(
    ListRecordingTemplateDefaultsUseCase.name,
  );

  constructor(
    private readonly defaults: RecordingTemplateDefaultRepository,
    private readonly listReadableOwners: ListReadableCollectiveOwnersUseCase,
    private readonly workspaceRead: AssertWorkspaceReadAccessUseCase,
    private readonly context: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingTemplateError)
  async execute(
    query: ListRecordingTemplateDefaultsQuery,
  ): Promise<ResolvedRecordingTemplateDefault[]> {
    this.logger.log(
      { scope: query.scope.type },
      'Listing recording template defaults',
    );
    const { userId, orgId } = getRequiredUserContext(this.context);
    const org = { type: 'org', orgId } as const;
    if (query.scope.type === 'workspace') {
      const { workspaceId } = query.scope;
      await this.workspaceRead.execute({ workspaceId });
      return this.defaults.findForOwners(
        [{ type: 'workspace', workspaceId }, org],
        { userId, orgId, teamIds: [], workspaceIds: [workspaceId] },
      );
    }
    const { teamIds } = await this.listReadableOwners.execute();
    return this.defaults.findForOwners(
      [
        { type: 'personal', userId },
        ...teamIds.map((teamId) => ({ type: 'team', teamId }) as const),
        org,
      ],
      { userId, orgId, teamIds, workspaceIds: [] },
    );
  }
}
