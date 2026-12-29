import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import {
  EnvironmentNotFoundError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import { EnvironmentSetupTokenFactory } from 'src/domain/environments/application/services/environment-setup-token.factory';
import type { EnvironmentWithSetupToken } from 'src/domain/environments/application/models/environment-with-setup-token.model';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { IssueEnvironmentSetupTokenCommand } from './issue-environment-setup-token.command';

/**
 * Replaces any earlier setup token. The credential of a connected runner stays
 * valid until a runner exchanges the new token.
 */
@Injectable()
export class IssueEnvironmentSetupTokenUseCase {
  private readonly logger = new Logger(IssueEnvironmentSetupTokenUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly setupTokenFactory: EnvironmentSetupTokenFactory,
    private readonly links: EnvironmentLinksRegistry,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    command: IssueEnvironmentSetupTokenCommand,
  ): Promise<EnvironmentWithSetupToken> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log(
      { orgId, environmentId: command.environmentId },
      'Issuing environment setup token',
    );

    const token = this.setupTokenFactory.issue();
    const environment = await this.environmentsRepository.replaceSetupToken(
      command.environmentId,
      orgId,
      { hash: token.hash, expiresAt: token.expiresAt },
    );
    if (!environment) {
      throw new EnvironmentNotFoundError(command.environmentId);
    }
    return {
      environment,
      online: this.links.isOnline(environment.id),
      setupToken: token.plaintext,
    };
  }
}
