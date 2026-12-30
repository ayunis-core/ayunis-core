import type { OparlEntityType } from './oparl-entity-type.enum';

/** A full listing removes at most this share of a type's rows; more looks like a broken listing. */
export const MAX_RECONCILIATION_DELETE_SHARE = 0.1;

export interface OparlTypeReconciliation {
  type: OparlEntityType;
  /** Rows of the type in the mirror. */
  total: number;
  /** Rows removing what the listing did not contain would remove, with what cascades from them. */
  removed: number;
}

export type OparlReconciliationVerdict =
  { deletes: true } | { deletes: false; reason: string };

/** How far a run's listing came. */
export interface OparlListingOutcome {
  /** Why the listing stopped; `null` when every list was read to its end. */
  listingError: string | null;
  /** Listed items without an OParl ID: skipped, but the listing is not complete. */
  invalidObjects: number;
}

/** Why a listing cannot tell what the system no longer has; `null` when it is complete. */
export function incompleteListingReason({
  listingError,
  invalidObjects,
}: OparlListingOutcome): string | null {
  return (
    listingError ??
    (invalidObjects > 0 ? `${invalidObjects} objects without ID` : null)
  );
}

/**
 * Whether a full listing may remove what it no longer lists: only after a
 * complete, error-free listing, and only if no type would lose more than
 * 10 % of its rows. Otherwise nothing is removed.
 */
export function reconciliationVerdict(
  incomplete: string | null,
  counts: OparlTypeReconciliation[],
): OparlReconciliationVerdict {
  if (incomplete) {
    return { deletes: false, reason: `Listing incomplete: ${incomplete}` };
  }
  const excessive = counts.filter(
    ({ total, removed }) =>
      removed > 0 && removed > total * MAX_RECONCILIATION_DELETE_SHARE,
  );
  if (excessive.length === 0) return { deletes: true };
  const detail = excessive
    .map(({ type, total, removed }) => `${type} ${removed} of ${total}`)
    .join(', ');
  return {
    deletes: false,
    reason: `Would remove more than 10 % of the rows: ${detail}`,
  };
}
