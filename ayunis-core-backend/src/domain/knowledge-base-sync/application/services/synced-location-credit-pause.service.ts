import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { SyncedLocationsRepository } from 'src/domain/knowledge-base-sync/application/ports/synced-locations.repository';
import { creditPauseEnd } from 'src/domain/knowledge-base-sync/domain/sync-schedule';
import type { SyncedLocation } from 'src/domain/knowledge-base-sync/domain/synced-location.entity';
import { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';
import {
  InferenceAdmissionGuard,
  isCreditExhaustion,
} from 'src/iam/quotas/application/services/inference-admission-guard.service';

/**
 * A sync is billed to the organization (OCR, transcription, embeddings) and
 * waits while its credits are used up instead of failing its files: the
 * location is paused and looks again when the pause ends, until a new budget
 * period or a raised budget lets it go on.
 */
@Injectable()
export class SyncedLocationCreditPause {
  private readonly logger = new Logger(SyncedLocationCreditPause.name);

  constructor(
    private readonly repository: SyncedLocationsRepository,
    private readonly admission: InferenceAdmissionGuard,
  ) {}

  /** The end of the pause the location now waits in, `null` while credits are available. */
  async pauseIfExhausted(location: SyncedLocation): Promise<Date | null> {
    try {
      await this.admission.ensureCreditsAvailable({ orgId: location.orgId });
      return null;
    } catch (error) {
      if (!isCreditExhaustion(error)) throw error;
      return this.pause(location.id);
    }
  }

  /** The end the location is now paused to, perhaps a longer pause's. */
  pause(locationId: UUID): Promise<Date> {
    const until = creditPauseEnd(new Date());
    this.logger.warn(
      { locationId, until },
      'Pausing the location sync until credits are available',
    );
    return this.repository.pause(
      locationId,
      until,
      SyncedLocationPauseReason.CREDITS,
    );
  }
}
