import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { sha256Hex } from 'src/common/util/sha256.util';
import { InvalidSetupTokenError } from 'src/domain/environments/application/environment-runner.errors';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { RegisteredRunner } from 'src/domain/environments/application/models/registered-runner.model';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentCredentialFactory } from 'src/domain/environments/application/services/environment-credential.factory';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { EnvironmentRunnerAccessService } from 'src/domain/environments/application/services/environment-runner-access.service';
import { RegisterEnvironmentRunnerCommand } from './register-environment-runner.command';

/**
 * Exchanges a setup token for the runner's credential. The token is checked
 * against its organization's feature flag before it is used up, so a runner
 * of a disabled organization can register once the flag is on.
 */
@Injectable()
export class RegisterEnvironmentRunnerUseCase {
  private readonly logger = new Logger(RegisterEnvironmentRunnerUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly credentialFactory: EnvironmentCredentialFactory,
    private readonly runnerAccess: EnvironmentRunnerAccessService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError, {
    databaseUnavailable: true,
  })
  async execute(
    command: RegisterEnvironmentRunnerCommand,
  ): Promise<RegisteredRunner> {
    const setupTokenHash = sha256Hex(command.setupToken);
    const orgId =
      await this.environmentsRepository.findOrgIdBySetupTokenHash(
        setupTokenHash,
      );
    if (!orgId) throw new InvalidSetupTokenError();
    await this.runnerAccess.assertAllowed(orgId);

    const credential = this.credentialFactory.issue();
    const registered = await this.environmentsRepository.exchangeSetupToken(
      setupTokenHash,
      credential.hash,
      new Date(),
    );
    if (!registered) throw new InvalidSetupTokenError();

    this.logger.log(
      { orgId, environmentId: registered.environmentId },
      'Environment runner registered',
    );
    this.links.end(registered.environmentId);
    return {
      environmentId: registered.environmentId,
      credential: credential.plaintext,
    };
  }
}
