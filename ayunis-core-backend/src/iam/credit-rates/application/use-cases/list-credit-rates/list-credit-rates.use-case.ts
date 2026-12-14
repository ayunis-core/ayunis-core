import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview.model';

@Injectable()
export class ListCreditRatesUseCase {
  private readonly logger = new Logger(ListCreditRatesUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(): Promise<CreditRateOverview[]> {
    this.logger.log('Listing credit rates');
    return await this.creditRateRepository.findAll();
  }
}
