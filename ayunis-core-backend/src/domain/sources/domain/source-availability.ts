import { SourceStatus } from './source-status.enum';

/**
 * Only READY sources are indexed with the org's current embedding model; one
 * being re-indexed would be compared against vectors of another model.
 */
export function isSearchable(status: SourceStatus): boolean {
  return status === SourceStatus.READY;
}

/** Re-indexing keeps the text and its chunk ids, so both stay usable. */
export function hasUsableContent(status: SourceStatus): boolean {
  return status === SourceStatus.READY || status === SourceStatus.REINDEXING;
}
