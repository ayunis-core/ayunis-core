import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';
import { CreateCreditRateCommand } from './create-credit-rate.command';

@Injectable()
export class CreateCreditRateUseCase {
  private readonly logger = new Logger(CreateCreditRateUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: CreateCreditRateCommand): Promise<CreditRate> {
    this.logger.log(
      {
        name: command.name,
        creditsPerEuro: command.creditsPerEuro,
        isDefault: command.isDefault,
      },
      'Creating credit rate',
    );
    return await this.creditRateRepository.create(
      new CreditRate({
        name: command.name,
        creditsPerEuro: command.creditsPerEuro,
        isDefault: command.isDefault,
      }),
    );
  }
}
