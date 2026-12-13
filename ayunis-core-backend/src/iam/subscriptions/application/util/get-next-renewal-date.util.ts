import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { isSeatBased } from 'src/iam/subscriptions/domain/subscription-type-guards';
import { getNextDate } from './get-date-for-anchor-and-cycle.util';

export function getNextRenewalDate(subscription: Subscription): Date {
  const now = new Date();

  if (now < subscription.startsAt) {
    return subscription.startsAt;
  }

  if (isSeatBased(subscription)) {
    if (subscription.cancelledAt) {
      if (subscription.cancelledAt < subscription.startsAt) {
        return subscription.startsAt;
      }
      return getNextDate({
        anchorDate: subscription.renewalCycleAnchor,
        targetDate: subscription.cancelledAt,
        cycle: subscription.renewalCycle,
      });
    }
    return getNextDate({
      anchorDate: subscription.renewalCycleAnchor,
      targetDate: now,
      cycle: subscription.renewalCycle,
    });
  }

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}
