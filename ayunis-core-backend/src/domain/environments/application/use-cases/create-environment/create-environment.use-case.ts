import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { EnvironmentSetupTokenFactory } from 'src/domain/environments/application/services/environment-setup-token.factory';
import { environmentOrThrow } from 'src/domain/environments/application/util/environment-write-result.util';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { CreateEnvironmentCommand } from './create-environment.command';
import type { EnvironmentWithSetupToken } from 'src/domain/environments/application/models/environment-with-setup-token.model';

/** New environments are assigned to nobody until an admin assigns them. */
@Injectable()
export class CreateEnvironmentUseCase {
  private readonly logger = new Logger(CreateEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly setupTokenFactory: EnvironmentSetupTokenFactory,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    command: CreateEnvironmentCommand,
  ): Promise<EnvironmentWithSetupToken> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log({ orgId }, 'Creating environment');

    const token = this.setupTokenFactory.issue();
    const environment = new Environment({
      orgId,
      name: command.name,
      description: command.description,
      instructions: command.instructions,
      setupTokenHash: token.hash,
      setupTokenExpiresAt: token.expiresAt,
    });
    const result = await this.environmentsRepository.create(environment);
    return {
      environment: environmentOrThrow(result, environment.id),
      online: false,
      setupToken: token.plaintext,
    };
  }
}
