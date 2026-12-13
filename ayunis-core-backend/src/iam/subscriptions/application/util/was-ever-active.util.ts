import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { getEffectiveAccessEnd } from './get-effective-access-end.util';

// A subscription cancelled before its start never granted access. Mirrored in
// SQL by the orgs module's org-lifecycle-sql.ts (WAS_EVER_ACTIVE); its
// integration spec fails if the two disagree.
export function wasEverActive(subscription: Subscription): boolean {
  if (new Date() < subscription.startsAt) {
    return false;
  }
  const endsAt = getEffectiveAccessEnd(subscription);
  return endsAt === null || endsAt > subscription.startsAt;
}
