import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository';
import { DeleteCreditRateCommand } from './delete-credit-rate.command';

@Injectable()
export class DeleteCreditRateUseCase {
  private readonly logger = new Logger(DeleteCreditRateUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: DeleteCreditRateCommand): Promise<void> {
    this.logger.log(
      { creditRateId: command.creditRateId },
      'Deleting credit rate',
    );
    const deleted = await this.creditRateRepository.delete(
      command.creditRateId,
    );
    if (!deleted) {
      throw new CreditRateNotFoundError(command.creditRateId);
    }
  }
}
