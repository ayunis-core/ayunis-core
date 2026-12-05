import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { SyncedLocationPauseReason } from './synced-location-pause-reason.enum';
import type { SyncedLocationProvider } from './synced-location-provider.enum';
import { SyncedLocationState } from './synced-location-state.enum';

export interface SyncedLocationParams {
  id?: UUID;
  orgId: UUID;
  knowledgeBaseId: UUID;
  location: string;
  cursor?: string | null;
  state?: SyncedLocationState;
  lastSyncedAt?: Date | null;
  nextSyncAt?: Date;
  syncingSince?: Date | null;
  pausedUntil?: Date | null;
  pauseReason?: SyncedLocationPauseReason | null;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * One URL a user added to a knowledge base; everything below it is synced
 * through the source of its provider.
 */
export abstract class SyncedLocation {
  abstract readonly provider: SyncedLocationProvider;
  readonly id: UUID;
  readonly orgId: UUID;
  readonly knowledgeBaseId: UUID;
  readonly location: string;
  /** The source's opaque position; `null` before the first sync. */
  readonly cursor: string | null;
  readonly state: SyncedLocationState;
  readonly lastSyncedAt: Date | null;
  /** When the next scheduled sync is due. */
  readonly nextSyncAt: Date;
  /** Since when a sync runs, until its files are processed; `null` between. */
  readonly syncingSince: Date | null;
  /**
   * Until when syncing waits after a provider outage or throttling, or while
   * the organization's credits are used up; once past, the pause is over.
   */
  readonly pausedUntil: Date | null;
  /** Why the location was last paused; `null` if it never was. */
  readonly pauseReason: SyncedLocationPauseReason | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(params: SyncedLocationParams) {
    this.id = params.id ?? randomUUID();
    this.orgId = params.orgId;
    this.knowledgeBaseId = params.knowledgeBaseId;
    this.location = params.location;
    this.cursor = params.cursor ?? null;
    this.state = params.state ?? SyncedLocationState.ACTIVE;
    this.lastSyncedAt = params.lastSyncedAt ?? null;
    this.nextSyncAt = params.nextSyncAt ?? new Date();
    this.syncingSince = params.syncingSince ?? null;
    this.pausedUntil = params.pausedUntil ?? null;
    this.pauseReason = params.pauseReason ?? null;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  /** The end of the pause the location is in at `now`, if any. */
  pausedAt(now: Date): Date | null {
    return this.pausedUntil && this.pausedUntil > now ? this.pausedUntil : null;
  }
}
