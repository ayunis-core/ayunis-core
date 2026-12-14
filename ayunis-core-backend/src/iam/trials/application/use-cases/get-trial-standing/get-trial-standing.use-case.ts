import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { GetCreditsConsumedQuery } from 'src/domain/usage/application/use-cases/get-credits-consumed/get-credits-consumed.query';
import { GetCreditsConsumedUseCase } from 'src/domain/usage/application/use-cases/get-credits-consumed/get-credits-consumed.use-case';
import { GetFirstAccessStartQuery } from 'src/iam/subscriptions/application/use-cases/get-first-access-start/get-first-access-start.query';
import { GetFirstAccessStartUseCase } from 'src/iam/subscriptions/application/use-cases/get-first-access-start/get-first-access-start.use-case';
import { TrialStanding } from 'src/iam/trials/application/models/trial-standing.model';
import { TrialRepository } from 'src/iam/trials/application/ports/trial.repository.port';
import { UnexpectedTrialError } from 'src/iam/trials/application/trial.errors';
import type { Trial } from 'src/iam/trials/domain/trial.entity';
import { GetTrialStandingQuery } from './get-trial-standing.query';

/**
 * The organization's trial with its credits used and remaining, or `null`
 * when it has none. Derived on every read: any subscription that has started,
 * whatever its type or source, ends the trial from its start, and usage
 * counts from `countingSince` until then.
 */
@Injectable()
export class GetTrialStandingUseCase {
  private readonly logger = new Logger(GetTrialStandingUseCase.name);

  constructor(
    private readonly trialRepository: TrialRepository,
    private readonly getFirstAccessStartUseCase: GetFirstAccessStartUseCase,
    private readonly getCreditsConsumedUseCase: GetCreditsConsumedUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedTrialError)
  async execute(query: GetTrialStandingQuery): Promise<TrialStanding | null> {
    this.logger.debug({ orgId: query.orgId }, 'Getting trial standing');
    const trial = await this.trialRepository.findByOrgId(query.orgId);
    if (!trial) {
      return null;
    }
    const endedAt = await this.getFirstAccessStartUseCase.execute(
      new GetFirstAccessStartQuery(query.orgId),
    );
    const creditsUsed = await this.creditsUsed(trial, endedAt);
    return new TrialStanding(trial, creditsUsed, endedAt !== null);
  }

  private async creditsUsed(trial: Trial, endedAt: Date | null) {
    if (endedAt && endedAt <= trial.countingSince) {
      return 0;
    }
    return this.getCreditsConsumedUseCase.execute(
      new GetCreditsConsumedQuery({
        orgId: trial.orgId,
        from: trial.countingSince,
        until: endedAt ?? undefined,
      }),
    );
  }
}
