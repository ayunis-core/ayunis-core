import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import type { CanAudienceUseEnvironmentQuery } from './can-audience-use-environment.query';

/**
 * Whether every user of an audience may use an environment of the caller's
 * organization by its assignments (`EnvironmentAssignments.reaches`). Reads
 * the assignments whatever the feature flag says, since they are kept while
 * it is off.
 */
@Injectable()
export class CanAudienceUseEnvironmentUseCase {
  private readonly logger = new Logger(CanAudienceUseEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly listReadableCollectiveOwnersUseCase: ListReadableCollectiveOwnersUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(query: CanAudienceUseEnvironmentQuery): Promise<boolean> {
    const { environmentId, audience } = query;
    this.logger.log(
      { environmentId, audience: audience.type },
      'Checking whether an audience may use an environment',
    );
    const { orgId } = getRequiredUserContext(this.contextService);
    const environment = await this.environmentsRepository.findByIdInOrg(
      environmentId,
      orgId,
    );
    if (!environment) return false;
    const { assignments } = environment;
    if (audience.type !== 'user') return assignments.reaches(audience);
    // An environment of the whole organization needs no membership lookup.
    if (assignments.reaches({ type: 'org' })) return true;
    const { teamIds } =
      await this.listReadableCollectiveOwnersUseCase.execute();
    return assignments.reaches({ type: 'user', teamIds });
  }
}
