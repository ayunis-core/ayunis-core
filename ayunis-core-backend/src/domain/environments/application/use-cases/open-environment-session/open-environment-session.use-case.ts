import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { InvalidRunnerCredentialError } from 'src/domain/environments/application/environment-runner.errors';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { OpenEnvironmentSessionCommand } from './open-environment-session.command';

/** Replaces the environment's session and stores what the runner offers. */
@Injectable()
export class OpenEnvironmentSessionUseCase {
  private readonly logger = new Logger(OpenEnvironmentSessionUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError, {
    databaseUnavailable: true,
  })
  async execute(command: OpenEnvironmentSessionCommand): Promise<string> {
    const { runner, manifest } = command;
    this.logger.log(
      { orgId: runner.orgId, environmentId: runner.environmentId },
      'Opening environment session',
    );
    const recorded = await this.environmentsRepository.recordRunnerActivity(
      runner,
      { seenAt: new Date(), manifest },
    );
    if (!recorded) throw new InvalidRunnerCredentialError();
    return this.links.open(runner.environmentId, runner.credentialHash);
  }
}
