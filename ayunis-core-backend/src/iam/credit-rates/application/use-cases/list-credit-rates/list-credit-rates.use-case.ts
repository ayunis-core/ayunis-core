import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository';
import type { CreditRate } from 'src/iam/credit-rates/domain/credit-rate.entity';

@Injectable()
export class ListCreditRatesUseCase {
  private readonly logger = new Logger(ListCreditRatesUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(): Promise<CreditRate[]> {
    this.logger.log('Listing credit rates');
    return await this.creditRateRepository.findAll();
  }
}
