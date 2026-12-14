import { assertNever } from 'src/common/util/assert-never';
import {
  isSeatBased,
  isUsageBased,
} from 'src/iam/subscriptions/domain/subscription-type-guards';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { getNextDate } from './get-date-for-anchor-and-cycle.util';

export function getCancellationAccessEnd(
  subscription: Subscription,
  cancelledAt: Date,
): Date {
  if (cancelledAt < subscription.startsAt) {
    return subscription.startsAt;
  }

  if (isSeatBased(subscription)) {
    return getNextDate({
      anchorDate: subscription.renewalCycleAnchor,
      targetDate: cancelledAt,
      cycle: subscription.renewalCycle,
    });
  }

  if (isUsageBased(subscription)) {
    // Usage is billed per calendar month in UTC, so the month that was
    // started is served in full.
    return new Date(
      Date.UTC(cancelledAt.getUTCFullYear(), cancelledAt.getUTCMonth() + 1, 1),
    );
  }

  return assertNever(subscription as never);
}
