import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { SyncedLocationsRepository } from 'src/domain/knowledge-base-sync/application/ports/synced-locations.repository.port';
import { creditPauseEnd } from 'src/domain/knowledge-base-sync/domain/sync-schedule';
import type { SyncedLocation } from 'src/domain/knowledge-base-sync/domain/synced-location.entity';
import { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';
import { isCreditExhaustion } from 'src/iam/quotas/application/quotas.errors';
import { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { EnsureCreditsAvailableUseCase } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { NoActiveSubscriptionError } from 'src/iam/subscriptions/application/subscription.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';

/**
 * A sync is billed to the organization (OCR, transcription, embeddings) and
 * waits while its credits are used up instead of failing its files: the
 * location is paused and looks again when the pause ends, until a new budget
 * period, a raised budget or trial allowance, or a subscription lets it go on.
 * The pause keeps why the credits were refused.
 */
@Injectable()
export class SyncedLocationCreditPause {
  private readonly logger = new Logger(SyncedLocationCreditPause.name);

  constructor(
    private readonly repository: SyncedLocationsRepository,
    private readonly ensureCreditsAvailable: EnsureCreditsAvailableUseCase,
  ) {}

  /** The end of the pause the location now waits in, `null` while credits are available. */
  async pauseIfExhausted(location: SyncedLocation): Promise<Date | null> {
    try {
      await this.ensureCreditsAvailable.execute(
        new EnsureCreditsAvailableQuery({ orgId: location.orgId }),
      );
      return null;
    } catch (error) {
      if (!isCreditExhaustion(error)) throw error;
      return this.pause(location.id, error);
    }
  }

  /**
   * The end the location is now paused to, perhaps a longer pause's, for the
   * credit `refusal`.
   */
  pause(locationId: UUID, refusal: unknown): Promise<Date> {
    const until = creditPauseEnd(new Date());
    const reason = creditPauseReasonOf(refusal);
    this.logger.warn(
      { locationId, until, reason },
      'Pausing the location sync until credits are available',
    );
    return this.repository.pause(locationId, until, reason);
  }
}

export function creditPauseReasonOf(
  refusal: unknown,
): SyncedLocationPauseReason {
  if (refusal instanceof TrialCreditsExhaustedError)
    return SyncedLocationPauseReason.TRIAL_CREDITS;
  if (refusal instanceof NoActiveSubscriptionError)
    return SyncedLocationPauseReason.NO_SUBSCRIPTION;
  return SyncedLocationPauseReason.CREDITS;
}
