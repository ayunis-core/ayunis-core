import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UsageRepository } from 'src/domain/usage/application/ports/usage.repository.port';
import { UnexpectedUsageError } from 'src/domain/usage/application/usage.errors';
import { GetCreditsConsumedQuery } from './get-credits-consumed.query';

/**
 * Credits the organization consumed in `[from, until)`, or since `from` when
 * open-ended. Unlike the monthly reads it is not clamped to the current
 * month, so it serves allowances that span months, such as a trial.
 */
@Injectable()
export class GetCreditsConsumedUseCase {
  private readonly logger = new Logger(GetCreditsConsumedUseCase.name);

  constructor(private readonly usageRepository: UsageRepository) {}

  @HandleUnexpectedErrors(UnexpectedUsageError)
  async execute(query: GetCreditsConsumedQuery): Promise<number> {
    this.logger.debug(
      {
        orgId: query.orgId,
        from: query.from.toISOString(),
        until: query.until?.toISOString(),
      },
      'Getting credits consumed',
    );
    return this.usageRepository.getCreditsConsumed(
      query.orgId,
      query.from,
      query.until,
    );
  }
}
