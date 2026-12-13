import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { UpdateCreditRateCommand } from './update-credit-rate.command';

@Injectable()
export class UpdateCreditRateUseCase {
  private readonly logger = new Logger(UpdateCreditRateUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: UpdateCreditRateCommand): Promise<CreditRate> {
    const { creditRateId, name, creditsPerEuro, isDefault } = command;
    this.logger.log(
      { creditRateId, name, creditsPerEuro, isDefault },
      'Updating credit rate',
    );
    return await this.creditRateRepository.update(creditRateId, {
      name,
      creditsPerEuro,
      isDefault,
    });
  }
}
