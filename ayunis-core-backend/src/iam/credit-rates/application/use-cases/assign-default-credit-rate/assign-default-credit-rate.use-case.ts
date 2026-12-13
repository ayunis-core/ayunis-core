import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { AssignDefaultCreditRateCommand } from './assign-default-credit-rate.command';

/**
 * Gives a new org the default credit rate, if there is one. Called inline by
 * org creation inside its transaction, so the org never exists without it.
 */
@Injectable()
export class AssignDefaultCreditRateUseCase {
  private readonly logger = new Logger(AssignDefaultCreditRateUseCase.name);

  constructor(
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: AssignDefaultCreditRateCommand): Promise<void> {
    const creditRateId = await this.orgCreditRateRepository.assignDefault(
      command.orgId,
    );
    this.logger.log(
      { orgId: command.orgId, creditRateId },
      'Assigned the default credit rate to org',
    );
  }
}
