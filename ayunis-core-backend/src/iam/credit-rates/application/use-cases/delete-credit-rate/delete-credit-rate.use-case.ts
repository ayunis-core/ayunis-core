import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateInUseError,
  CreditRateNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { DeleteCreditRateCommand } from './delete-credit-rate.command';

@Injectable()
export class DeleteCreditRateUseCase {
  private readonly logger = new Logger(DeleteCreditRateUseCase.name);

  constructor(
    private readonly creditRateRepository: CreditRateRepository,
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: DeleteCreditRateCommand): Promise<void> {
    this.logger.log(
      { creditRateId: command.creditRateId },
      'Deleting credit rate',
    );
    // The foreign key refuses the delete while an org has the credit rate,
    // also when it is assigned concurrently; the count only names how many.
    const deletion = await this.creditRateRepository.delete(
      command.creditRateId,
    );
    if (deletion === 'not-found') {
      throw new CreditRateNotFoundError(command.creditRateId);
    }
    if (deletion === 'assigned') {
      throw new CreditRateInUseError(
        command.creditRateId,
        await this.orgCreditRateRepository.countOrgsByCreditRateId(
          command.creditRateId,
        ),
      );
    }
  }
}
