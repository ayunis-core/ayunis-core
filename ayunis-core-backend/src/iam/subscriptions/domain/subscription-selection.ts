import type { UUID } from 'crypto';
import type { Subscription } from './subscription.entity';
import type { UsageBasedSubscription } from './usage-based-subscription.entity';
import { isUsageBased } from './subscription-type-guards';
import {
  MultipleActiveSubscriptionsError,
  SubscriptionNotFoundError,
} from './subscription.errors';

/**
 * The subscription serving the organization, `null` when none is. Several at
 * once are refused rather than silently resolved to one of them (AYC-938).
 */
export function selectServingSubscription(
  subscriptions: Subscription[],
  orgId: UUID,
): Subscription | null {
  const serving = subscriptions.filter((entry) => entry.isActive());
  if (serving.length > 1) throw new MultipleActiveSubscriptionsError(orgId);
  return serving.at(0) ?? null;
}

/** Unlike `selectServingSubscription`, accepts several serving at once. */
export function selectServingUsageBased(
  subscriptions: Subscription[],
): UsageBasedSubscription | null {
  return (
    subscriptions.filter((entry) => entry.isActive()).find(isUsageBased) ?? null
  );
}

/**
 * When the first subscription that ever granted access started, `null` while
 * none has.
 */
export function firstAccessStart(subscriptions: Subscription[]): Date | null {
  const starts = subscriptions
    .filter((entry) => entry.wasEverActive())
    .map(({ startsAt }) => startsAt.getTime());
  return starts.length > 0 ? new Date(Math.min(...starts)) : null;
}

/**
 * The newest subscription whose access period has not ended. This keeps
 * scheduled subscriptions manageable while preventing an ended recovery record
 * from receiving mutations instead of the subscription still serving.
 *
 * Only for super-admin-only mutations. Anything the org-admin invite flow can
 * reach (seat updates) must keep resolving the serving subscription instead.
 */
export function selectManageableSubscription(
  subscriptions: Subscription[],
  orgId: UUID,
  allowEndedFallback = false,
): Subscription {
  selectServingSubscription(subscriptions, orgId);
  const current = selectCurrentSubscription(subscriptions);
  if (!current || (!allowEndedFallback && !current.hasOpenAccess())) {
    throw new SubscriptionNotFoundError(orgId);
  }
  return current;
}

/**
 * The record the super-admin view presents as the organization's current
 * subscription: the newest one whose access has not ended, falling back to
 * the newest record overall once every subscription has ended. Mutations and
 * the read model must agree on this choice, otherwise the UI offers controls
 * for one record while the use cases act on another.
 */
export function selectCurrentSubscription(
  subscriptions: Subscription[],
): Subscription | null {
  return (
    newest(subscriptions.filter((entry) => entry.hasOpenAccess())) ??
    newest(subscriptions)
  );
}

function newest(subscriptions: Subscription[]): Subscription | null {
  return subscriptions.reduce<Subscription | null>(
    (latest, subscription) =>
      latest && latest.createdAt >= subscription.createdAt
        ? latest
        : subscription,
    null,
  );
}
