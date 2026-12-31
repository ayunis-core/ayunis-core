import type { Readable } from 'stream';
import type {
  ListedChanges,
  SyncItemSkipReason,
} from 'src/domain/knowledge-base-sync/domain/sync-item';

export enum SyncSourceOutcome {
  CHANGES = 'changes',
  CONTENT = 'content',
  /** The source no longer grants access to the location. */
  ACCESS_LOST = 'access_lost',
  THROTTLED = 'throttled',
  /** The item no longer exists. */
  GONE = 'gone',
  /** Reading the item showed that it cannot be processed. */
  UNPROCESSABLE = 'unprocessable',
}

export interface SyncAccessLost {
  outcome: SyncSourceOutcome.ACCESS_LOST;
}

export interface SyncThrottled {
  outcome: SyncSourceOutcome.THROTTLED;
  retryAt: Date;
}

export interface SyncChanges extends ListedChanges {
  outcome: SyncSourceOutcome.CHANGES;
  /** Opaque; passed back on the next listing. */
  cursor: string;
}

export interface SyncItemContent {
  outcome: SyncSourceOutcome.CONTENT;
  content: Readable;
  size: number;
}

export interface SyncItemGone {
  outcome: SyncSourceOutcome.GONE;
}

export interface SyncItemUnprocessable {
  outcome: SyncSourceOutcome.UNPROCESSABLE;
  reason: SyncItemSkipReason;
}

export type SyncChangesResult = SyncChanges | SyncAccessLost | SyncThrottled;

export type SyncItemContentResult =
  | SyncItemContent
  | SyncItemGone
  | SyncItemUnprocessable
  | SyncAccessLost
  | SyncThrottled;
