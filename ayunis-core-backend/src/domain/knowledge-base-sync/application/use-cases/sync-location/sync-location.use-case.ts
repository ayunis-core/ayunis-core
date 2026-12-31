import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { KnowledgeBasesConstants } from 'src/domain/knowledge-bases/domain/knowledge-bases.constants';
import {
  SyncedLocationNotFoundError,
  UnexpectedKnowledgeBaseSyncError,
} from 'src/domain/knowledge-base-sync/application/knowledge-base-sync.errors';
import {
  SyncSourceOutcome,
  type SyncChanges,
} from 'src/domain/knowledge-base-sync/application/models/sync-source-results.model';
import { SyncedLocationsRepository } from 'src/domain/knowledge-base-sync/application/ports/synced-locations.repository.port';
import {
  SyncPlanApplier,
  type AppliedSync,
} from 'src/domain/knowledge-base-sync/application/services/sync-plan-applier.service';
import { EnabledSyncProviders } from 'src/domain/knowledge-base-sync/application/services/enabled-sync-providers.service';
import { SyncSources } from 'src/domain/knowledge-base-sync/application/services/sync-sources.service';
import { SyncedLocationCreditPause } from 'src/domain/knowledge-base-sync/application/services/synced-location-credit-pause.service';
import type { SyncItem } from 'src/domain/knowledge-base-sync/domain/sync-item';
import type { SyncedLocation } from 'src/domain/knowledge-base-sync/domain/synced-location.entity';
import { SyncedFileSkipReason } from 'src/domain/knowledge-base-sync/domain/synced-file-skip-reason.enum';
import { SyncedFileState } from 'src/domain/knowledge-base-sync/domain/synced-file-state.enum';
import { throttlePauseEnd } from 'src/domain/knowledge-base-sync/domain/sync-schedule';
import { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';
import { CheckSourceFileAcceptanceQuery } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.query';
import { CheckSourceFileAcceptanceUseCase } from 'src/domain/sources/application/use-cases/check-source-file-acceptance/check-source-file-acceptance.use-case';
import { SourceFileRejection } from 'src/domain/sources/domain/source-file-rejection.enum';
import { SyncLocationCommand } from './sync-location.command';
import {
  SyncLocationOutcome,
  type SyncLocationResult,
  type SyncSummary,
} from './sync-location.result';

/**
 * The listing of a location's sync: its source's changes since the cursor
 * are reconciled with the location's files and documents, and the location
 * is marked as syncing. Runs without a user, in a run of the sync queue that
 * then feeds the files to processing (`NextSyncedFileBatchUseCase`). Lists
 * nothing while the location is paused, also for the organization's used-up
 * credits.
 */
@Injectable()
export class SyncLocationUseCase {
  private readonly logger = new Logger(SyncLocationUseCase.name);

  constructor(
    private readonly repository: SyncedLocationsRepository,
    private readonly sources: SyncSources,
    private readonly checkAcceptance: CheckSourceFileAcceptanceUseCase,
    private readonly applier: SyncPlanApplier,
    private readonly providers: EnabledSyncProviders,
    private readonly creditPause: SyncedLocationCreditPause,
  ) {}

  @HandleUnexpectedErrors(UnexpectedKnowledgeBaseSyncError)
  async execute(command: SyncLocationCommand): Promise<SyncLocationResult> {
    this.logger.log({ locationId: command.locationId }, 'execute');
    const location = await this.repository.findById(command.locationId);
    if (!location) throw new SyncedLocationNotFoundError(command.locationId);
    if (!(await this.providers.includes(location.provider, location.orgId)))
      return { outcome: SyncLocationOutcome.DISABLED };
    const now = new Date();
    // While the organization's credits are used up, a sync does not start.
    const pausedUntil =
      location.pausedAt(now) ??
      (await this.creditPause.pauseIfExhausted(location));
    if (pausedUntil)
      return { outcome: SyncLocationOutcome.PAUSED, retryAt: pausedUntil };
    await this.repository.recordSyncStarted(location.id, now);

    const changes = await this.sources.listChanges(location);
    switch (changes.outcome) {
      case SyncSourceOutcome.ACCESS_LOST:
        await this.repository.markNoLongerAccessible(
          location.id,
          location.lastSyncedAt,
        );
        return { outcome: SyncLocationOutcome.ACCESS_LOST };
      case SyncSourceOutcome.THROTTLED: {
        const retryAt = await this.repository.pause(
          location.id,
          throttlePauseEnd(changes.retryAt, new Date()),
          SyncedLocationPauseReason.PROVIDER,
        );
        return { outcome: SyncLocationOutcome.THROTTLED, retryAt };
      }
      case SyncSourceOutcome.CHANGES:
        return this.reconcile(location, changes);
    }
  }

  private async reconcile(
    location: SyncedLocation,
    changes: SyncChanges,
  ): Promise<SyncLocationResult> {
    const rejections = await this.rejections(changes.items);
    const applied = await this.applier.apply(location, changes, rejections);
    if (!applied) return { outcome: SyncLocationOutcome.SUPERSEDED };
    const summary = this.summarize(applied);
    this.logger.log({ locationId: location.id, ...summary }, 'Synced');
    return { outcome: SyncLocationOutcome.SYNCED, summary };
  }

  private async rejections(
    items: SyncItem[],
  ): Promise<Map<string, SyncedFileSkipReason>> {
    const rejections = new Map<string, SyncedFileSkipReason>();
    // A provider may list an item twice in one round; the last one counts.
    const listed = new Map(items.map((item) => [item.id, item]));
    for (const item of listed.values()) {
      const reason =
        item.unprocessableReason ?? (await this.uploadRejection(item));
      if (reason) rejections.set(item.id, reason);
    }
    return rejections;
  }

  /** Synced files are held to the limits of uploads to a knowledge base. */
  private async uploadRejection(
    item: SyncItem,
  ): Promise<SyncedFileSkipReason | null> {
    const rejection = await this.checkAcceptance.execute(
      new CheckSourceFileAcceptanceQuery({
        fileName: item.fileName ?? item.name,
        size: item.size,
        maxFileSizeBytes: KnowledgeBasesConstants.MAX_FILE_SIZE_BYTES,
      }),
    );
    return rejection ? UPLOAD_SKIP_REASONS[rejection] : null;
  }

  private summarize({ plan, createdSourceIds }: AppliedSync): SyncSummary {
    const count = (state: SyncedFileState) =>
      plan.files.filter((file) => file.state === state).length;
    return {
      added: createdSourceIds.length,
      removed: plan.removed.length,
      relabelled: plan.relabelled,
      contentChanged: plan.contentChanged.length,
      skipped: count(SyncedFileState.SKIPPED),
      notSyncedLimitReached: count(SyncedFileState.AWAITING_CAPACITY),
    };
  }
}

const UPLOAD_SKIP_REASONS: Record<SourceFileRejection, SyncedFileSkipReason> = {
  [SourceFileRejection.UNSUPPORTED_TYPE]: SyncedFileSkipReason.UNSUPPORTED_TYPE,
  [SourceFileRejection.TOO_LARGE]: SyncedFileSkipReason.TOO_LARGE,
};
