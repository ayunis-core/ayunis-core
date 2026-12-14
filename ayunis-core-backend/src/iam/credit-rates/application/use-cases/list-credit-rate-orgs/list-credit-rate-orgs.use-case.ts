import { Injectable, Logger } from '@nestjs/common';
import type { Paginated } from 'src/common/pagination';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type { CreditRateOrg } from 'src/iam/credit-rates/application/models/credit-rate-org.model';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { ListCreditRateOrgsQuery } from './list-credit-rate-orgs.query';

@Injectable()
export class ListCreditRateOrgsUseCase {
  private readonly logger = new Logger(ListCreditRateOrgsUseCase.name);

  constructor(
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(
    query: ListCreditRateOrgsQuery,
  ): Promise<Paginated<CreditRateOrg>> {
    this.logger.log(
      { creditRateId: query.creditRateId },
      'Listing orgs with credit rate',
    );
    const orgs = await this.orgCreditRateRepository.findOrgsByCreditRateId(
      query.creditRateId,
      { limit: query.limit, offset: query.offset },
    );
    if (!orgs) {
      throw new CreditRateNotFoundError(query.creditRateId);
    }
    return orgs;
  }
}
