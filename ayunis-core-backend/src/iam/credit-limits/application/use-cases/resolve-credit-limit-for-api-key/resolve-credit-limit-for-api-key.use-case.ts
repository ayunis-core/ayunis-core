import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedCreditLimitError } from 'src/iam/credit-limits/application/credit-limits.errors';
import { CreditLimitRepository } from 'src/iam/credit-limits/application/ports/credit-limit.repository.port';
import { ResolveCreditLimitForApiKeyQuery } from './resolve-credit-limit-for-api-key.query';
import type { CreditLimitForApiKey } from './resolve-credit-limit-for-api-key.result';

@Injectable()
export class ResolveCreditLimitForApiKeyUseCase {
  private readonly logger = new Logger(ResolveCreditLimitForApiKeyUseCase.name);

  constructor(private readonly creditLimitRepository: CreditLimitRepository) {}

  @HandleUnexpectedErrors(UnexpectedCreditLimitError)
  async execute(
    query: ResolveCreditLimitForApiKeyQuery,
  ): Promise<CreditLimitForApiKey> {
    this.logger.log(
      { orgId: query.orgId, apiKeyId: query.apiKeyId },
      'Resolving credit limit for API key',
    );

    const limit = await this.creditLimitRepository.findByApiKeyId(
      query.orgId,
      query.apiKeyId,
    );
    return { monthlyCreditLimit: limit?.monthlyCredits ?? null };
  }
}
