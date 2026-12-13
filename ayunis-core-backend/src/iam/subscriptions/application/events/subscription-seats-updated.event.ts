import type { UUID } from 'crypto';
import type { SeatBasedSubscriptionEventData } from 'src/iam/subscriptions/application/models/subscription-event-data.model';

export class SubscriptionSeatsUpdatedEvent {
  static readonly EVENT_NAME = 'subscription.seats-updated';

  constructor(
    public readonly orgId: UUID,
    public readonly payload: SeatBasedSubscriptionEventData,
  ) {}
}
