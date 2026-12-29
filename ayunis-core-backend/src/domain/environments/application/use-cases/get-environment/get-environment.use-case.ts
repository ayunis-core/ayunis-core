import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import {
  EnvironmentNotFoundError,
  UnexpectedEnvironmentError,
} from 'src/domain/environments/application/environments.errors';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { GetEnvironmentQuery } from './get-environment.query';

@Injectable()
export class GetEnvironmentUseCase {
  private readonly logger = new Logger(GetEnvironmentUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly links: EnvironmentLinksRegistry,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(query: GetEnvironmentQuery): Promise<EnvironmentWithStatus> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log(
      { orgId, environmentId: query.environmentId },
      'Getting environment',
    );
    const environment = await this.environmentsRepository.findByIdInOrg(
      query.environmentId,
      orgId,
    );
    if (!environment) {
      throw new EnvironmentNotFoundError(query.environmentId);
    }
    return { environment, online: this.links.isOnline(environment.id) };
  }
}
