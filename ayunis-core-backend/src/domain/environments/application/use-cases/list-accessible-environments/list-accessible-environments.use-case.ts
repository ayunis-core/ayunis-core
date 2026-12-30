import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { Environment } from 'src/domain/environments/domain/environment.entity';
import { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';

/**
 * The environments the signed-in user may use: those assigned to their
 * organization and those assigned to a team they are a member of now.
 * Membership is read on every call, so a user removed from a team loses its
 * environments at once. Callers check the feature flag themselves.
 */
@Injectable()
export class ListAccessibleEnvironmentsUseCase {
  private readonly logger = new Logger(ListAccessibleEnvironmentsUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly listReadableCollectiveOwnersUseCase: ListReadableCollectiveOwnersUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(): Promise<Environment[]> {
    const { orgId, teamIds } =
      await this.listReadableCollectiveOwnersUseCase.execute();
    this.logger.log(
      { orgId, teamCount: teamIds.length },
      'Listing accessible environments',
    );
    return this.environmentsRepository.findAssigned(orgId, teamIds);
  }
}
