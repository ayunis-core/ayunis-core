import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  CreditRateOrgNotFoundError,
  UnexpectedCreditRateError,
} from 'src/iam/credit-rates/application/credit-rates.errors';
import type { OrgCreditRate } from 'src/iam/credit-rates/application/models/org-credit-rate.model';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { SetOrgCreditRateCommand } from './set-org-credit-rate.command';

@Injectable()
export class SetOrgCreditRateUseCase {
  private readonly logger = new Logger(SetOrgCreditRateUseCase.name);

  constructor(
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(command: SetOrgCreditRateCommand): Promise<OrgCreditRate> {
    const { orgId, creditRateId } = command;
    this.logger.log({ orgId, creditRateId }, 'Setting credit rate of org');

    if (creditRateId === null) {
      if (!(await this.orgCreditRateRepository.unassign(orgId))) {
        throw new CreditRateOrgNotFoundError(orgId);
      }
      return { orgId, creditRate: null };
    }

    await this.orgCreditRateRepository.assign(orgId, creditRateId);
    const orgCreditRate = await this.orgCreditRateRepository.findByOrgId(orgId);
    if (!orgCreditRate) {
      throw new CreditRateOrgNotFoundError(orgId);
    }
    return orgCreditRate;
  }
}
