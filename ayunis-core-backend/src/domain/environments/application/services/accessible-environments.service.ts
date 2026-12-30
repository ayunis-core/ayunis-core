import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlag } from 'src/config/feature-flag';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import type { Environment } from 'src/domain/environments/domain/environment.entity';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';

/**
 * The environments the signed-in user may use: those of their organization
 * assigned to it as a whole or to a team they are a member of now. None while
 * remote environments are off for the organization. Flag and membership are
 * read on every call, so a user removed from a team loses its environments
 * at once.
 */
@Injectable()
export class AccessibleEnvironmentsService {
  private readonly logger = new Logger(AccessibleEnvironmentsService.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly listReadableCollectiveOwnersUseCase: ListReadableCollectiveOwnersUseCase,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly contextService: ContextService,
  ) {}

  /** Whether remote environments are on for the user's organization. */
  async isEnabled(): Promise<boolean> {
    const { orgId } = getRequiredUserContext(this.contextService);
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.RemoteEnvironments].enabled;
  }

  async list(): Promise<Environment[]> {
    if (!(await this.isEnabled())) return [];
    const { orgId } = getRequiredUserContext(this.contextService);
    const { teamIds } =
      await this.listReadableCollectiveOwnersUseCase.execute();
    this.logger.log(
      { orgId, teamCount: teamIds.length },
      'Listing accessible environments',
    );
    return this.environmentsRepository.findAssigned(orgId, teamIds);
  }

  async find(environmentId: UUID): Promise<Environment | null> {
    const environments = await this.list();
    return environments.find(({ id }) => id === environmentId) ?? null;
  }
}
