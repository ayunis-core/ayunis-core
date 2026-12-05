import type { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';

export interface SyncedLocationPause {
  /** When the location's pause ends, also when a longer pause was in place. */
  until: Date;
  /**
   * What the job paused for; only provider outages count toward its outage
   * pauses.
   */
  reason: SyncedLocationPauseReason;
}
