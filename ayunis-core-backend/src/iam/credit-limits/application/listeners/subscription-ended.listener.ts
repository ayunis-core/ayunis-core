import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { UUID } from 'crypto';
import { SubscriptionCancelledEvent } from 'src/iam/subscriptions/application/events/subscription-cancelled.event';
import { SubscriptionExpiredEvent } from 'src/iam/subscriptions/application/events/subscription-expired.event';
import { IsUsageBasedSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/is-usage-based-subscription/is-usage-based-subscription.query';
import { IsUsageBasedSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/is-usage-based-subscription/is-usage-based-subscription.use-case';
import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { endsUsageBasedAccess } from 'src/iam/credit-limits/domain/usage-based-access';
import { RemoveOrgCreditLimitsCommand } from 'src/iam/credit-limits/application/use-cases/remove-org-credit-limits/remove-org-credit-limits.command';
import { RemoveOrgCreditLimitsUseCase } from 'src/iam/credit-limits/application/use-cases/remove-org-credit-limits/remove-org-credit-limits.use-case';

@Injectable()
export class SubscriptionEndedListener {
  private readonly logger = new Logger(SubscriptionEndedListener.name);

  constructor(
    private readonly removeOrgCreditLimitsUseCase: RemoveOrgCreditLimitsUseCase,
    private readonly isUsageBasedSubscriptionUseCase: IsUsageBasedSubscriptionUseCase,
  ) {}

  @OnEvent(SubscriptionCancelledEvent.EVENT_NAME, { suppressErrors: false })
  async handleSubscriptionCancelled(
    event: SubscriptionCancelledEvent,
  ): Promise<void> {
    // Only a cancellation that ends access at once (a replacement, a synced
    // revocation) clears the limits here.
    if (endsUsageBasedAccess(event.payload, new Date())) {
      await this.clearUnlessSuccessorServes(event.orgId, 'cancellation');
    }
  }

  @OnEvent(SubscriptionExpiredEvent.EVENT_NAME, { suppressErrors: false })
  async handleSubscriptionExpired(
    event: SubscriptionExpiredEvent,
  ): Promise<void> {
    if (event.payload.type === SubscriptionType.USAGE_BASED) {
      await this.clearUnlessSuccessorServes(event.orgId, 'expiry');
    }
  }

  // Limits belong to the org, not to one subscription: when a successor is
  // already serving (a trial that ran out with the paid term in place), the
  // ended subscription must not take the successor's caps with it. The
  // usage-based check reads the database on every host; the has-active use
  // case answers true on self-hosted installs without looking.
  private async clearUnlessSuccessorServes(
    orgId: UUID,
    cause: 'cancellation' | 'expiry',
  ): Promise<void> {
    const successorServes = await this.isUsageBasedSubscriptionUseCase.execute(
      new IsUsageBasedSubscriptionQuery(orgId),
    );
    if (successorServes) {
      this.logger.log(
        { orgId, cause },
        'Keeping credit limits: another usage-based subscription serves the org',
      );
      return;
    }
    this.logger.log(
      { orgId, cause },
      'Clearing credit limits after usage-based subscription ended',
    );
    await this.removeOrgCreditLimitsUseCase.execute(
      new RemoveOrgCreditLimitsCommand(orgId),
    );
  }
}
