import { Injectable, Logger } from '@nestjs/common';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { FeatureFlag } from 'src/config/feature-flag';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';

/**
 * The environments the signed-in user may use, with whether each is online
 * now: those of their organization assigned to it as a whole or to a team
 * they are a member of now. None while remote environments are off for the
 * organization. Flag and membership are read on every call, so a user
 * removed from a team loses its environments at once.
 */
@Injectable()
export class ListAccessibleEnvironmentsUseCase {
  private readonly logger = new Logger(ListAccessibleEnvironmentsUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly listReadableCollectiveOwnersUseCase: ListReadableCollectiveOwnersUseCase,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(): Promise<EnvironmentWithStatus[]> {
    const { orgId } = getRequiredUserContext(this.contextService);
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    if (!flags[FeatureFlag.RemoteEnvironments].enabled) return [];
    const { teamIds } =
      await this.listReadableCollectiveOwnersUseCase.execute();
    this.logger.log(
      { orgId, teamCount: teamIds.length },
      'Listing accessible environments',
    );
    const environments = await this.environmentsRepository.findAssigned(
      orgId,
      teamIds,
    );
    return environments.map((environment) => ({
      environment,
      online: this.links.isOnline(environment.id),
    }));
  }
}
