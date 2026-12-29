import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { sha256Hex } from 'src/common/util/sha256.util';
import {
  InvalidRunnerCredentialError,
  RemoteEnvironmentsDisabledError,
} from 'src/domain/environments/application/environment-runner.errors';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { RunnerCredential } from 'src/domain/environments/application/models/runner-credential.model';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { EnvironmentRunnerAccessService } from 'src/domain/environments/application/services/environment-runner-access.service';
import { AuthenticateEnvironmentRunnerCommand } from './authenticate-environment-runner.command';

/**
 * Runs on every runner request, so a revoked or replaced credential, a
 * deleted environment, a deactivated organization or a disabled feature
 * stops the runner with its next request.
 */
@Injectable()
export class AuthenticateEnvironmentRunnerUseCase {
  private readonly logger = new Logger(
    AuthenticateEnvironmentRunnerUseCase.name,
  );

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly runnerAccess: EnvironmentRunnerAccessService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError, {
    databaseUnavailable: true,
  })
  async execute(
    command: AuthenticateEnvironmentRunnerCommand,
  ): Promise<RunnerCredential> {
    if (!command.credential) throw new InvalidRunnerCredentialError();
    const credentialHash = sha256Hex(command.credential);
    const runner =
      await this.environmentsRepository.findRunnerCredential(credentialHash);
    if (!runner || !sameHash(runner.credentialHash, credentialHash)) {
      this.logger.debug('Rejected an environment runner credential');
      throw new InvalidRunnerCredentialError();
    }
    try {
      await this.runnerAccess.assertAllowed(runner.orgId);
    } catch (error) {
      if (error instanceof RemoteEnvironmentsDisabledError) {
        this.links.end(runner.environmentId);
      }
      throw error;
    }
    return runner;
  }
}

function sameHash(stored: string, presented: string): boolean {
  const a = Buffer.from(stored);
  const b = Buffer.from(presented);
  return a.length === b.length && timingSafeEqual(a, b);
}
