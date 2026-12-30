import type { UUID } from 'crypto';
import type { Subscription } from './subscription.entity';
import {
  InvalidSubscriptionDataError,
  SubscriptionAccessOverlapError,
} from './subscription.errors';

interface AccessPeriod {
  startsAt: Date;
  endsAt: Date | null;
}

export function accessPeriodsOverlap(
  left: AccessPeriod,
  right: AccessPeriod,
): boolean {
  if (isEmpty(left) || isEmpty(right)) {
    return false;
  }
  const leftEndsAfterRightStarts =
    left.endsAt === null || left.endsAt > right.startsAt;
  const rightEndsAfterLeftStarts =
    right.endsAt === null || right.endsAt > left.startsAt;
  return leftEndsAfterRightStarts && rightEndsAfterLeftStarts;
}

/**
 * Whether `candidate` would serve at the same time as one of `others`. The
 * candidate counts with its stored end, so a cancellation stored without one
 * counts as open-ended.
 */
export function overlapsAccessOf(
  candidate: AccessPeriod,
  others: Subscription[],
): boolean {
  return others.some((other) =>
    accessPeriodsOverlap(candidate, {
      startsAt: other.startsAt,
      endsAt: other.accessEnd(),
    }),
  );
}

export function assertNoAccessOverlap(
  candidate: AccessPeriod & { orgId: UUID },
  others: Subscription[],
): void {
  if (overlapsAccessOf(candidate, others)) {
    throw new SubscriptionAccessOverlapError(candidate.orgId);
  }
}

export interface OverlapCorrection {
  authoritativeSubscriptionId: UUID;
  adjustments: { subscriptionId: UUID }[];
  reason: string;
}

/** A correction keeps one serving subscription and ends every other one. */
export function assertCompleteCorrection(
  correction: OverlapCorrection,
  serving: Subscription[],
): void {
  if (serving.length < 2) {
    throw new InvalidSubscriptionDataError(
      'At least two serving subscriptions are required',
    );
  }
  const { authoritativeSubscriptionId: keptId, adjustments } = correction;
  if (!serving.some(({ id }) => id === keptId)) {
    throw new InvalidSubscriptionDataError(
      'The authoritative subscription must currently be serving',
    );
  }
  const adjusted = new Set(adjustments.map((entry) => entry.subscriptionId));
  const conflicting = serving.filter(({ id }) => id !== keptId);
  if (
    adjusted.size !== adjustments.length ||
    adjusted.size !== conflicting.length ||
    conflicting.some(({ id }) => !adjusted.has(id))
  ) {
    throw new InvalidSubscriptionDataError(
      'Every conflicting subscription must have exactly one access end adjustment',
    );
  }
  if (!correction.reason.trim()) {
    throw new InvalidSubscriptionDataError('A correction reason is required');
  }
}

function isEmpty(period: AccessPeriod): boolean {
  return period.endsAt !== null && period.endsAt <= period.startsAt;
}
