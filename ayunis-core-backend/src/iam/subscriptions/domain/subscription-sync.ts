import { SubscriptionType } from './value-objects/subscription-type.enum';
import type { Subscription } from './subscription.entity';
import { isSeatBased, isUsageBased } from './subscription-type-guards';
import { selectCurrentSubscription } from './subscription-selection';
import { InvalidSubscriptionSyncError } from './subscription.errors';

type ContractTerms = { startsAt: Date; endsAt: Date | null } & (
  | { type: SubscriptionType.SEAT_BASED; noOfSeats: number }
  | { type: SubscriptionType.USAGE_BASED; monthlyCredits: number }
);

/** Refuses an external contract that contradicts itself. */
export function assertValidSyncContract(contract: {
  subscription: ContractTerms | null;
  academyActive: boolean;
  revoke: boolean;
}): void {
  const { subscription, academyActive, revoke } = contract;
  if (
    (revoke && (subscription !== null || academyActive)) ||
    (!subscription && academyActive)
  ) {
    throw new InvalidSubscriptionSyncError(
      'Revoked or absent subscriptions cannot grant Academy access',
    );
  }
  if (subscription) assertValidTerms(subscription);
}

function assertValidTerms(terms: ContractTerms): void {
  const allowance =
    terms.type === SubscriptionType.SEAT_BASED
      ? terms.noOfSeats
      : terms.monthlyCredits;
  if (!Number.isSafeInteger(allowance) || allowance <= 0) {
    throw new InvalidSubscriptionSyncError(
      'Subscription allowance must be a positive safe integer',
    );
  }
  if (terms.endsAt && terms.endsAt <= terms.startsAt) {
    throw new InvalidSubscriptionSyncError(
      'Subscription end must follow its start',
    );
  }
}

/** The subscription an external contract starting at `startsAt` applies to. */
export function selectSyncSubscription(
  all: Subscription[],
  startsAt: Date,
): Subscription | null {
  const scheduled =
    startsAt > new Date()
      ? all.find(
          (entry) =>
            entry.startsAt.getTime() === startsAt.getTime() &&
            entry.hasUnendedAccessPeriod(),
        )
      : undefined;
  return (
    scheduled ??
    all.find((entry) => entry.isActive()) ??
    selectCurrentSubscription(all)
  );
}

/** Scheduled subscriptions the external contract makes obsolete. */
export function selectSuperseded(
  all: Subscription[],
  current: Subscription | null,
): Subscription[] {
  return all.filter(
    (entry) =>
      entry.id !== current?.id &&
      entry.startsAt > new Date() &&
      entry.hasUnendedAccessPeriod(),
  );
}

/** Whether the contract needs a new record instead of an update in place. */
export function needsReplacement(
  current: Subscription,
  contract: { type: SubscriptionType; startsAt: Date },
): boolean {
  const now = new Date();
  const end = current.accessEnd();
  return (
    current.type !== contract.type ||
    (contract.startsAt > now && current.startsAt < contract.startsAt) ||
    (end !== null && end <= now && contract.startsAt >= end)
  );
}

/** The contract's start, moved behind access that was already granted. */
export function syncedAccessStart(
  contractStart: Date,
  others: Subscription[],
  replaced: Subscription | null,
): Date {
  const now = Date.now();
  const ends = others
    .filter((entry) => entry.wasEverActive())
    .flatMap((entry) => entry.accessEnd()?.getTime() ?? [])
    .filter((end) => end <= now);
  if (replaced) {
    ends.push(Math.min(replaced.accessEnd()?.getTime() ?? now, now));
  }
  return new Date(Math.max(contractStart.getTime(), ...ends));
}

/** When `current` stops serving in favor of a successor. */
export function replacedAccessEnd(
  current: Subscription,
  successorStart: Date,
  now: Date,
): Date {
  // An unstarted contract is retired at once, so its old start can't grant access.
  return current.accessEndOnReplacement(
    current.startsAt > now ? now : successorStart,
  );
}

/** A copy of `subscription` whose access ends now. */
export function endedNow(subscription: Subscription): Subscription {
  const now = new Date();
  const ended = subscription.clone();
  ended.endAccess(now, now);
  ended.markUpdated(now);
  return ended;
}

export function hasSameTerms(left: Subscription, right: Subscription): boolean {
  return termsOf(left) === termsOf(right);
}

function termsOf(subscription: Subscription): string {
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
    billing: subscription.billingInfo.details(),
  });
}
