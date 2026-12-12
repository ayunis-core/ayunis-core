import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { HasActiveSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.query';
import { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { GetTrialStandingQuery } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.query';
import { RoutineSubscriptionRequiredError } from 'src/domain/routines/application/routines.errors';

/**
 * The subscription gate a chat message passes (`@RequireSubscription()` on
 * send-message), applied to a routine execution: an active subscription
 * admits it, otherwise a trial with credits remaining does.
 */
@Injectable()
export class RoutineSubscriptionGate {
  constructor(
    private readonly hasActiveSubscriptionUseCase: HasActiveSubscriptionUseCase,
    private readonly getTrialStandingUseCase: GetTrialStandingUseCase,
  ) {}

  async admit(orgId: UUID): Promise<void> {
    const { hasActiveSubscription } =
      await this.hasActiveSubscriptionUseCase.execute(
        new HasActiveSubscriptionQuery(orgId),
      );
    if (hasActiveSubscription) return;
    const standing = await this.getTrialStandingUseCase.execute(
      new GetTrialStandingQuery(orgId),
    );
    if (!standing || standing.exhausted) {
      throw new RoutineSubscriptionRequiredError({ orgId });
    }
  }
}
