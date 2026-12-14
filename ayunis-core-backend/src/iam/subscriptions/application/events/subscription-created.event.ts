import type { UUID } from 'crypto';
import type { SubscriptionEventData } from 'src/iam/subscriptions/application/models/subscription-event-data.model';

export class SubscriptionCreatedEvent {
  static readonly EVENT_NAME = 'subscription.created';

  constructor(
    public readonly orgId: UUID,
    public readonly payload: SubscriptionEventData,
  ) {}
}
