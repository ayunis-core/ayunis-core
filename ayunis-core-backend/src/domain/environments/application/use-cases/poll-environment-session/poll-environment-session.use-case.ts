import { Injectable, Logger } from '@nestjs/common';
import type { PollResponse } from '@ayunis/environment-protocol';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { InvalidRunnerCredentialError } from 'src/domain/environments/application/environment-runner.errors';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { PollEnvironmentSessionCommand } from './poll-environment-session.command';

/** Answers the runner's long poll; every poll refreshes `last_seen_at`. */
@Injectable()
export class PollEnvironmentSessionUseCase {
  private readonly logger = new Logger(PollEnvironmentSessionUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError, {
    databaseUnavailable: true,
  })
  async execute(command: PollEnvironmentSessionCommand): Promise<PollResponse> {
    const { runner, sessionId } = command;
    this.logger.debug(
      { environmentId: runner.environmentId, ack: command.request.ack },
      'Environment runner polling',
    );
    const recorded = await this.environmentsRepository.recordRunnerActivity(
      runner,
      { seenAt: new Date() },
    );
    if (!recorded) throw new InvalidRunnerCredentialError();
    return this.links.poll(
      { ...runner, sessionId },
      command.request,
      command.signal,
    );
  }
}
