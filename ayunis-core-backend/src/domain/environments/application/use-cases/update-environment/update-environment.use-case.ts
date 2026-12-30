import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import {
  EnvironmentTeamNotFoundError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import { environmentOrThrow } from 'src/domain/environments/application/util/environment-write-result.util';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { FindTeamsByIdsAndOrgIdUseCase } from 'src/iam/teams/application/use-cases/find-teams-by-ids-and-org-id/find-teams-by-ids-and-org-id.use-case';
import { UpdateEnvironmentCommand } from './update-environment.command';

@Injectable()
export class UpdateEnvironmentUseCase {
  private readonly logger = new Logger(UpdateEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly findTeamsByIdsAndOrgIdUseCase: FindTeamsByIdsAndOrgIdUseCase,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    command: UpdateEnvironmentCommand,
  ): Promise<EnvironmentWithStatus> {
    const { orgId } = getRequiredUserContext(this.contextService);
    const { environmentId, changes } = command;
    this.logger.log(
      {
        orgId,
        environmentId,
        fields: Object.keys(changes).filter(
          (field) => changes[field as keyof typeof changes] !== undefined,
        ),
      },
      'Updating environment',
    );

    if (changes.assignments) {
      await this.requireTeamsOfOrg([...changes.assignments.teamIds], orgId);
    }
    const result = await this.environmentsRepository.update(
      environmentId,
      orgId,
      changes,
    );
    const environment = environmentOrThrow(result, environmentId);
    return { environment, online: this.links.isOnline(environment.id) };
  }

  private async requireTeamsOfOrg(teamIds: UUID[], orgId: UUID): Promise<void> {
    if (teamIds.length === 0) return;
    const teams = await this.findTeamsByIdsAndOrgIdUseCase.execute({
      teamIds,
      orgId,
    });
    if (teams.length !== teamIds.length) {
      throw new EnvironmentTeamNotFoundError();
    }
  }
}
