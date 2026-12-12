import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { UpdateCreditRateCommand } from './update-credit-rate.command';

@Injectable()
export class UpdateCreditRateUseCase {
  private readonly logger = new Logger(UpdateCreditRateUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: UpdateCreditRateCommand): Promise<CreditRate> {
    this.logger.log(
      {
        creditRateId: command.creditRateId,
        name: command.name,
        creditsPerEuro: command.creditsPerEuro,
      },
      'Updating credit rate',
    );
    const updated = await this.creditRateRepository.update(
      command.creditRateId,
      { name: command.name, creditsPerEuro: command.creditsPerEuro },
    );
    if (!updated) {
      throw new CreditRateNotFoundError(command.creditRateId);
    }
    return updated;
  }
}
