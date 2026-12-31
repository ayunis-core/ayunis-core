import type { SyncedFileSkipReason } from './synced-file-skip-reason.enum';

/** Why a source already knows an item cannot be processed. */
export type SyncItemSkipReason =
  | SyncedFileSkipReason.UNSUPPORTED_TYPE
  | SyncedFileSkipReason.TOO_LARGE
  | SyncedFileSkipReason.ENCRYPTED;

/** A file below a synced location, as its source lists it. */
export interface SyncItem {
  /** Stable across renames and moves. */
  id: string;
  /** Path below the location, including the file name. */
  path: string;
  name: string;
  /**
   * The name its content is typed and stored by, when `name` does not tell
   * the type (a web page's title); defaults to `name`.
   */
  fileName?: string;
  /** Where a citation opens it; without one, citations open the stored file. */
  url?: string;
  /** Changes whenever the content changes, and only then. */
  version: string;
  size: number;
  unprocessableReason?: SyncItemSkipReason;
}

/** What a source lists below a location. */
export interface ListedChanges {
  /** Added and changed items, including renamed and moved ones. */
  items: SyncItem[];
  /** Items gone from the location; may include IDs never listed. */
  removedItemIds: string[];
  /**
   * Items the source could not read this time; their files stay as they
   * are, also when missing from a full listing.
   */
  keptItemIds: string[];
  /** The items are everything below the location: whatever is not listed is gone. */
  fullListing: boolean;
}
