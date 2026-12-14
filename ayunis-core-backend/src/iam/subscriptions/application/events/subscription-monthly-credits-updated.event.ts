import type { UUID } from 'crypto';
import type { UsageBasedSubscriptionEventData } from 'src/iam/subscriptions/application/models/subscription-event-data.model';

export class SubscriptionMonthlyCreditsUpdatedEvent {
  static readonly EVENT_NAME = 'subscription.monthly-credits-updated';

  constructor(
    public readonly orgId: UUID,
    public readonly payload: UsageBasedSubscriptionEventData,
  ) {}
}
