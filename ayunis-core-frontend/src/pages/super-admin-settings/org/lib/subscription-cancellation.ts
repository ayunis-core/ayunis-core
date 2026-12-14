import type { SubscriptionResponseDto } from '@ayunis/api-client';
import { utcDateToLocal } from './subscription-start-date';

type CancellableSubscription = Pick<
  SubscriptionResponseDto,
  'type' | 'startsAt' | 'endsAt' | 'nextRenewalDate'
>;

export type CancelledSubscriptionState =
  'scheduled' | 'never-started' | 'running' | 'ended';

function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

// Previews the backend's getCancellationAccessEnd for the confirmation dialog;
// the stored endsAt is authoritative once the subscription is cancelled.
export function cancellationAccessEnd(
  subscription: CancellableSubscription,
  now: Date,
): Date | null {
  if (new Date(subscription.startsAt) > now) return null;
  const ruleEnd =
    subscription.type === 'USAGE_BASED'
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
      : toDate(subscription.nextRenewalDate);
  const fixedEnd = toDate(subscription.endsAt);
  if (!ruleEnd) return fixedEnd;
  return fixedEnd && fixedEnd < ruleEnd ? fixedEnd : ruleEnd;
}

// endsAt is exclusive, so access that ends at midnight lasted through the
// previous day.
export function lastAccessDay(endsAt: string | Date): Date {
  return utcDateToLocal(new Date(new Date(endsAt).getTime() - 1).toISOString());
}

export function cancelledSubscriptionState(
  subscription: Pick<SubscriptionResponseDto, 'startsAt' | 'endsAt'>,
  now: Date,
): CancelledSubscriptionState {
  const startsAt = new Date(subscription.startsAt);
  if (startsAt > now) return 'scheduled';
  if (!subscription.endsAt) return 'running';
  const endsAt = new Date(subscription.endsAt);
  // Cancelled before its start: the end is the start, so it served nobody.
  if (endsAt <= startsAt) return 'never-started';
  return endsAt <= now ? 'ended' : 'running';
}
