import { Injectable, Logger } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SetOrgModelsMemoryAccessUseCase } from 'src/domain/models/application/use-cases/set-org-models-memory-access/set-org-models-memory-access.use-case';
import { OnboardingUnexpectedError } from 'src/iam/onboarding/application/onboarding.errors';
import { MarkOrgSetupCompletedUseCase } from 'src/iam/orgs/application/use-cases/mark-org-setup-completed/mark-org-setup-completed.use-case';

/**
 * Finishes the org setup of the admin's welcome with their memory answer,
 * which applies to every language model of the organization. The org is
 * marked first, so an admin who finishes second changes no models.
 */
@Injectable()
export class CompleteOrgSetupUseCase {
  private readonly logger = new Logger(CompleteOrgSetupUseCase.name);

  constructor(
    private readonly markOrgSetupCompletedUseCase: MarkOrgSetupCompletedUseCase,
    private readonly setOrgModelsMemoryAccessUseCase: SetOrgModelsMemoryAccessUseCase,
  ) {}

  @HandleUnexpectedErrors(OnboardingUnexpectedError)
  @Transactional()
  async execute(memoryEnabled: boolean): Promise<void> {
    this.logger.log({ memoryEnabled }, 'execute');
    await this.markOrgSetupCompletedUseCase.execute();
    await this.setOrgModelsMemoryAccessUseCase.execute(memoryEnabled);
  }
}
