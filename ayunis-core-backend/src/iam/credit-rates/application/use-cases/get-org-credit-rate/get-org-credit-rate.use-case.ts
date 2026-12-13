import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateOrgNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate.model';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { GetOrgCreditRateQuery } from './get-org-credit-rate.query';

@Injectable()
export class GetOrgCreditRateUseCase {
  private readonly logger = new Logger(GetOrgCreditRateUseCase.name);

  constructor(
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(query: GetOrgCreditRateQuery): Promise<OrgCreditRate> {
    this.logger.log({ orgId: query.orgId }, 'Getting credit rate of org');
    const orgCreditRate = await this.orgCreditRateRepository.findByOrgId(
      query.orgId,
    );
    if (!orgCreditRate) {
      throw new CreditRateOrgNotFoundError(query.orgId);
    }
    return orgCreditRate;
  }
}
