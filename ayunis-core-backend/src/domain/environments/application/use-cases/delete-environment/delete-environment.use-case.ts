import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import {
  EnvironmentNotFoundError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { DeleteEnvironmentCommand } from './delete-environment.command';

@Injectable()
export class DeleteEnvironmentUseCase {
  private readonly logger = new Logger(DeleteEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(command: DeleteEnvironmentCommand): Promise<void> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log(
      { orgId, environmentId: command.environmentId },
      'Deleting environment',
    );
    const deleted = await this.environmentsRepository.delete(
      command.environmentId,
      orgId,
    );
    if (!deleted) {
      throw new EnvironmentNotFoundError(command.environmentId);
    }
    this.links.end(command.environmentId);
  }
}
