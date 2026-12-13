import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditRateError } from 'src/iam/credit-rates/application/credit-rates.errors';
import { OrgCreditRateRepository } from 'src/iam/credit-rates/application/ports/org-credit-rate.repository.port';
import { PlatformConfigNotFoundError } from 'src/iam/platform-config/application/platform-config.errors';
import { GetCreditsPerEuroUseCase } from 'src/iam/platform-config/application/use-cases/get-credits-per-euro/get-credits-per-euro.use-case';
import { GetOrgCreditsPerEuroQuery } from './get-org-credits-per-euro.query';

/**
 * The credits per euro an org's usage is converted at: its credit rate's
 * value, else the global platform-config value. Read on every call, so a
 * change applies to the next usage entry.
 */
@Injectable()
export class GetOrgCreditsPerEuroUseCase {
  private readonly logger = new Logger(GetOrgCreditsPerEuroUseCase.name);

  constructor(
    private readonly orgCreditRateRepository: OrgCreditRateRepository,
    private readonly getCreditsPerEuroUseCase: GetCreditsPerEuroUseCase,
  ) {}

  /** Returns `null` when the org has no credit rate and no global value is set. */
  @HandleUnexpectedErrors(UnexpectedCreditRateError)
  async execute(query: GetOrgCreditsPerEuroQuery): Promise<number | null> {
    const creditRateValue =
      await this.orgCreditRateRepository.findCreditsPerEuroByOrgId(query.orgId);
    if (creditRateValue !== null) {
      return creditRateValue;
    }
    try {
      return await this.getCreditsPerEuroUseCase.execute();
    } catch (error) {
      if (error instanceof PlatformConfigNotFoundError) {
        this.logger.warn(
          { orgId: query.orgId, error: error.message },
          'No credits per euro configured',
        );
        return null;
      }
      throw error;
    }
  }
}
