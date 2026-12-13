import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { NoActiveSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { HasActiveSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.query';
import { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';
import { GetTrialStandingQuery } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.query';
import { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';

/**
 * Admits a paid call of an organization without a credit budget: any active
 * subscription (seat-based; self-hosted counts as one) admits it without a
 * credit limit, otherwise a trial with credits remaining does. A trial a
 * started subscription ended counts as no trial.
 */
@Injectable()
export class TrialCreditGuardService {
  private readonly logger = new Logger(TrialCreditGuardService.name);

  constructor(
    private readonly hasActiveSubscriptionUseCase: HasActiveSubscriptionUseCase,
    private readonly getTrialStandingUseCase: GetTrialStandingUseCase,
  ) {}

  async ensureSubscribedOrTrialCreditsLeft(orgId: UUID): Promise<void> {
    const { hasActiveSubscription } =
      await this.hasActiveSubscriptionUseCase.execute(
        new HasActiveSubscriptionQuery(orgId),
      );
    if (hasActiveSubscription) return;

    const standing = await this.getTrialStandingUseCase.execute(
      new GetTrialStandingQuery(orgId),
    );
    if (standing && !standing.exhausted) return;

    if (standing && !standing.endedBySubscription) {
      this.logger.warn(
        {
          orgId,
          creditAllowance: standing.trial.creditAllowance,
          creditsUsed: standing.creditsUsed,
        },
        'Trial credits exhausted',
      );
      throw new TrialCreditsExhaustedError({ orgId });
    }
    this.logger.warn({ orgId }, 'No active subscription and no trial');
    throw new NoActiveSubscriptionError({ orgId });
  }
}
