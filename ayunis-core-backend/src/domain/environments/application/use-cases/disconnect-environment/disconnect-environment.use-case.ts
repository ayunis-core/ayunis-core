import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  EnvironmentNotFoundError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { DisconnectEnvironmentCommand } from './disconnect-environment.command';

/**
 * Revokes the runner's credential and ends its session. A pending setup
 * token stays valid, so the environment can be set up again with it.
 */
@Injectable()
export class DisconnectEnvironmentUseCase {
  private readonly logger = new Logger(DisconnectEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    command: DisconnectEnvironmentCommand,
  ): Promise<EnvironmentWithStatus> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log(
      { orgId, environmentId: command.environmentId },
      'Disconnecting environment',
    );
    const environment = await this.environmentsRepository.revokeCredential(
      command.environmentId,
      orgId,
    );
    if (!environment) {
      throw new EnvironmentNotFoundError(command.environmentId);
    }
    this.links.end(environment.id);
    return { environment, online: false };
  }
}
