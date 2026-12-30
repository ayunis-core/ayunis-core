import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { EnvironmentsRepository } from 'src/domain/environments/application/ports/environments.repository.port';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { Environment } from 'src/domain/environments/domain/environment.entity';

@Injectable()
export class ListEnvironmentsUseCase {
  private readonly logger = new Logger(ListEnvironmentsUseCase.name);

  constructor(
    private readonly environmentsRepository: EnvironmentsRepository,
    private readonly contextService: ContextService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(): Promise<Environment[]> {
    const { orgId } = getRequiredUserContext(this.contextService);
    this.logger.log({ orgId }, 'Listing environments');
    return this.environmentsRepository.findAllByOrg(orgId);
  }
}
