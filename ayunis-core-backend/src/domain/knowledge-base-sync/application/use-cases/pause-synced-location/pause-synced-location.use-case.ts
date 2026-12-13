import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedKnowledgeBaseSyncError } from 'src/domain/knowledge-base-sync/application/knowledge-base-sync.errors';
import { SyncedLocationsRepository } from 'src/domain/knowledge-base-sync/application/ports/synced-locations.repository';
import {
  creditPauseReasonOf,
  SyncedLocationCreditPause,
} from 'src/domain/knowledge-base-sync/application/services/synced-location-credit-pause.service';
import { outagePauseEnd } from 'src/domain/knowledge-base-sync/domain/sync-schedule';
import { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';
import { PauseSourceProcessingCommand } from 'src/domain/sources/application/use-cases/pause-source-processing/pause-source-processing.command';
import { PauseSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/pause-source-processing/pause-source-processing.use-case';
import { isCreditExhaustion } from 'src/iam/quotas/application/services/inference-admission-guard.service';
import { PauseSyncedLocationCommand } from './pause-synced-location.command';
import type { SyncedLocationPause } from './pause-synced-location.result';

/**
 * Backs off from a provider outage (OCR, embeddings, the source system) or
 * the organization's used-up credits: the location's sync pauses instead of
 * failing its files one by one; its other jobs wait for the pause too.
 * `null` when the failure is neither, or the job paused often enough for
 * outages and fails as usual. Credits are waited for as long as it takes.
 */
@Injectable()
export class PauseSyncedLocationUseCase {
  private readonly logger = new Logger(PauseSyncedLocationUseCase.name);

  constructor(
    private readonly repository: SyncedLocationsRepository,
    private readonly creditPause: SyncedLocationCreditPause,
    private readonly pauseSourceProcessing: PauseSourceProcessingUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedKnowledgeBaseSyncError)
  async execute(
    command: PauseSyncedLocationCommand,
  ): Promise<SyncedLocationPause | null> {
    const { processingSourceId } = command.params;
    const pause = await this.pauseLocation(command);
    if (!pause) return null;
    // The stale-processing cleanup would otherwise fail a replacement that
    // waits for the pause longer than a job runs.
    if (processingSourceId)
      await this.pauseSourceProcessing.execute(
        new PauseSourceProcessingCommand(processingSourceId),
      );
    return pause;
  }

  private async pauseLocation({
    params: { locationId, error, pausesMade },
  }: PauseSyncedLocationCommand): Promise<SyncedLocationPause | null> {
    if (isCreditExhaustion(error))
      return {
        until: await this.creditPause.pause(locationId, error),
        reason: creditPauseReasonOf(error),
      };
    const until = outagePauseEnd(error, pausesMade, new Date());
    if (!until) return null;
    this.logger.warn(
      { locationId, until, pausesMade, err: error as Error },
      'Pausing the location sync for a provider outage',
    );
    return {
      until: await this.repository.pause(
        locationId,
        until,
        SyncedLocationPauseReason.PROVIDER,
      ),
      reason: SyncedLocationPauseReason.PROVIDER,
    };
  }
}
