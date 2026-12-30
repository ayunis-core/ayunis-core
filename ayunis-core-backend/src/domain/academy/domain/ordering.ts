import type { UUID } from 'crypto';
import { InvalidReorderError } from './academy.errors';

/** Positions are 0-based; `maxPosition` is null when there are no items yet. */
export function nextPosition(maxPosition: number | null): number {
  return (maxPosition ?? -1) + 1;
}

/** A reorder must name exactly the current items, in any order. */
export function assertSameIdSet(
  currentIds: UUID[],
  submittedIds: UUID[],
): void {
  const current = new Set<UUID>(currentIds);
  const submitted = new Set<UUID>(submittedIds);
  const missing = currentIds.filter((id) => !submitted.has(id));
  const extra = submittedIds.filter((id) => !current.has(id));
  if (missing.length > 0 || extra.length > 0) {
    throw new InvalidReorderError({ missing, extra });
  }
}
