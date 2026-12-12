import type { UUID } from 'crypto';
import type { SyncedLocationsRepository } from 'src/domain/knowledge-base-sync/application/ports/synced-locations.repository';
import { SyncedLocationCreditPause } from 'src/domain/knowledge-base-sync/application/services/synced-location-credit-pause.service';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';

/** The organization's credits, as the quotas module admits paid work. */
export interface FakeCredits {
  exhausted: boolean;
  /** Why credits are refused while exhausted; a used-up monthly budget unless set. */
  refusal?: Error;
}

export function creditPauseFor(
  repository: SyncedLocationsRepository,
  credits: FakeCredits,
): SyncedLocationCreditPause {
  return new SyncedLocationCreditPause(repository, {
    ensureCreditsAvailable: ({ orgId }: { orgId: UUID }) =>
      credits.exhausted
        ? Promise.reject(
            credits.refusal ??
              new CreditBudgetExceededError({
                orgId,
                creditsUsed: 1000,
                monthlyCredits: 1000,
              }),
          )
        : Promise.resolve(),
  } as never);
}
