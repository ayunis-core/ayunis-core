import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';

@Injectable()
export class ListEnvironmentsUseCase {
  private readonly logger = new Logger(ListEnvironmentsUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(): Promise<EnvironmentWithStatus[]> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log({ orgId }, 'Listing environments');
    const environments = await this.environmentsRepository.findAllByOrg(orgId);
    return environments.map((environment) => ({
      environment,
      online: this.links.isOnline(environment.id),
    }));
  }
}
