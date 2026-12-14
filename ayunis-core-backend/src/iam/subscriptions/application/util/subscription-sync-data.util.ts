import type { SubscriptionSyncData } from 'src/iam/subscriptions/application/models/subscription-sync-state.model';
import { getCancellationAccessEnd } from 'src/iam/subscriptions/application/util/get-cancellation-access-end.util';
import { getEffectiveAccessEnd } from 'src/iam/subscriptions/application/util/get-effective-access-end.util';
import { isActive } from 'src/iam/subscriptions/application/util/is-active.util';
import { selectCurrentSubscription } from 'src/iam/subscriptions/application/util/find-manageable-subscription.util';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import {
  isSeatBased,
  isUsageBased,
} from 'src/iam/subscriptions/domain/subscription-type-guards';

export function cloneSubscriptionWithType(
  subscription: Subscription,
): Subscription {
  const copy = structuredClone(subscription);
  Object.setPrototypeOf(copy, Object.getPrototypeOf(subscription) as object);
  return copy;
}

export function subscriptionSyncSignature(subscription: Subscription): string {
  const billing = subscription.billingInfo;
  return JSON.stringify({
    type: subscription.type,
    startsAt: subscription.startsAt,
    cancelledAt: subscription.cancelledAt,
    endsAt: subscription.endsAt,
    seats: isSeatBased(subscription)
      ? {
          count: subscription.noOfSeats,
          price: subscription.pricePerSeat,
          cycle: subscription.renewalCycle,
          anchor: subscription.renewalCycleAnchor,
        }
      : undefined,
    monthlyCredits: isUsageBased(subscription)
      ? subscription.monthlyCredits
      : undefined,
    billing: {
      companyName: billing.companyName,
      street: billing.street,
      houseNumber: billing.houseNumber,
      postalCode: billing.postalCode,
      city: billing.city,
      country: billing.country,
      vatNumber: billing.vatNumber,
      subText: billing.subText,
    },
  });
}

export function hasUnendedAccessPeriod(subscription: Subscription): boolean {
  const end = getEffectiveAccessEnd(subscription);
  return end === null || (end > new Date() && end > subscription.startsAt);
}

export function selectSyncSubscription(
  all: Subscription[],
  data: SubscriptionSyncData,
): Subscription | null {
  const scheduled =
    data.startsAt > new Date()
      ? all.find(
          (entry) =>
            entry.startsAt.getTime() === data.startsAt.getTime() &&
            hasUnendedAccessPeriod(entry),
        )
      : undefined;
  return scheduled ?? all.find(isActive) ?? selectCurrentSubscription(all);
}

export function endSynchronizedAccess(
  subscription: Subscription,
): Subscription {
  const ended = cloneSubscriptionWithType(subscription);
  ended.cancelledAt ??= new Date();
  ended.endsAt = new Date();
  ended.updatedAt = new Date();
  return ended;
}

// A cancellation synced without an end date gets Core's own cutoff, stored
// once. A cancellation Core already holds keeps the end it was stored with,
// including none: deriving it again could extend or restore access.
export function storeSyncedCancellationEnd(
  candidate: Subscription,
  current: Subscription | null,
): void {
  if (!candidate.cancelledAt || candidate.endsAt) return;
  const alreadyStored =
    current !== null &&
    current.id === candidate.id &&
    current.cancelledAt?.getTime() === candidate.cancelledAt.getTime();
  candidate.endsAt = alreadyStored
    ? current.endsAt
    : getCancellationAccessEnd(candidate, candidate.cancelledAt);
}
