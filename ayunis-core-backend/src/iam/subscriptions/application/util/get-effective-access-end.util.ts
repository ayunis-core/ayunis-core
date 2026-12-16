import { isUsageBased } from 'src/iam/subscriptions/domain/subscription-type-guards';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { getCancellationAccessEnd } from './get-cancellation-access-end.util';

// Mirrored in SQL by the orgs module's org-lifecycle-sql.ts (super-admin
// lifecycle status); its integration spec fails if the two disagree.
export function getEffectiveAccessEnd(subscription: Subscription): Date | null {
  if (subscription.endsAt) {
    return subscription.endsAt;
  }
  if (subscription.cancelledAt) {
    return getUnstoredCancellationEnd(subscription, subscription.cancelledAt);
  }
  return null;
}

// Every cancellation now stores its end. A usage-based row without one was
// cancelled while that still ended access at once, and must stay ended:
// applying today's month-end rule would put it back into service.
function getUnstoredCancellationEnd(
  subscription: Subscription,
  cancelledAt: Date,
): Date {
  if (isUsageBased(subscription) && cancelledAt >= subscription.startsAt) {
    return cancelledAt;
  }
  return getCancellationAccessEnd(subscription, cancelledAt);
}
