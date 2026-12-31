import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';

/**
 * A cancelled subscription keeps serving until its access end, and without a
 * stored end until the month ends. Its limits must hold for as long as it does.
 */
export function endsUsageBasedAccess(
  cancelled: { type: SubscriptionType; endsAt: Date | null },
  now: Date,
): boolean {
  const stillServes = !cancelled.endsAt || cancelled.endsAt > now;
  return cancelled.type === SubscriptionType.USAGE_BASED && !stillServes;
}
