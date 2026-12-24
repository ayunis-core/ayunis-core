import type { NotificationType } from '@ayunis/api-client/schemas';

/** What is new for the user, shown under the new chat's composer. */
export interface UnreadUpdates {
  /** A type without unread notifications shows no tab. */
  readonly notifications: readonly {
    readonly type: NotificationType;
    readonly count: number;
  }[];
  /** Unread product updates; without it there is no product-updates tab. */
  readonly releaseNotes?: number;
}
