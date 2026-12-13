import type { PendingSubscriptionEvent } from 'src/iam/subscriptions/application/models/pending-subscription-event.model';
import type { PendingAddonEvent } from 'src/iam/addons/application/models/pending-addon-event.model';

export type PendingBillingEvent = PendingSubscriptionEvent | PendingAddonEvent;

export interface PersistedBillingEvent {
  name: string;
  event: unknown;
}
