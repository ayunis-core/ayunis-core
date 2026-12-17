import type { UUID } from 'crypto';
import type { CostEntry } from 'src/domain/usage/domain/cost-window';

/**
 * The EUR cost of the entries attributed to one user of an organization.
 * Organization and API-key entries never count; unpriced entries count as 0.
 */
export abstract class UserCostRepository {
  /** The cost of the entries recorded after each of `starts`, in its order. */
  abstract sumCostSince(
    organizationId: UUID,
    userId: UUID,
    starts: Date[],
  ): Promise<number[]>;

  /** The priced entries recorded after `start`, oldest first. */
  abstract findCostEntriesSince(
    organizationId: UUID,
    userId: UUID,
    start: Date,
  ): Promise<CostEntry[]>;
}
