import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type { CreditRateOverview } from 'src/iam/credit-rates/application/models/credit-rate-overview.model';
import { CreditRateRepository } from 'src/iam/credit-rates/application/ports/credit-rate.repository.port';
import { GetCreditRateQuery } from './get-credit-rate.query';

@Injectable()
export class GetCreditRateUseCase {
  private readonly logger = new Logger(GetCreditRateUseCase.name);

  constructor(private readonly creditRateRepository: CreditRateRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(query: GetCreditRateQuery): Promise<CreditRateOverview> {
    this.logger.log(
      { creditRateId: query.creditRateId },
      'Getting credit rate',
    );
    const overview = await this.creditRateRepository.findById(
      query.creditRateId,
    );
    if (!overview) {
      throw new CreditRateNotFoundError(query.creditRateId);
    }
    return overview;
  }
}
