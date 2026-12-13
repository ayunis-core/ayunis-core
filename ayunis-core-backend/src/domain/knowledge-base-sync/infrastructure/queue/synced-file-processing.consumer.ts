import type { UUID } from 'crypto';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { DelayedError, Job } from 'bullmq';
import { ContextService } from 'src/common/context/services/context.service';
import { ingestionConcurrency } from 'src/config/ingestion.config';
import type { SyncedFileJobData } from 'src/domain/knowledge-base-sync/application/ports/synced-file-jobs.port';
import { CompleteSyncedFileProcessingCommand } from 'src/domain/knowledge-base-sync/application/use-cases/complete-synced-file-processing/complete-synced-file-processing.command';
import { CompleteSyncedFileProcessingUseCase } from 'src/domain/knowledge-base-sync/application/use-cases/complete-synced-file-processing/complete-synced-file-processing.use-case';
import { FailSyncedFileProcessingCommand } from 'src/domain/knowledge-base-sync/application/use-cases/fail-synced-file-processing/fail-synced-file-processing.command';
import { FailSyncedFileProcessingUseCase } from 'src/domain/knowledge-base-sync/application/use-cases/fail-synced-file-processing/fail-synced-file-processing.use-case';
import { StartSyncedFileProcessingCommand } from 'src/domain/knowledge-base-sync/application/use-cases/start-synced-file-processing/start-synced-file-processing.command';
import {
  StartSyncedFileProcessingOutcome,
  type StartSyncedFileProcessingResult,
} from 'src/domain/knowledge-base-sync/application/use-cases/start-synced-file-processing/start-synced-file-processing.result';
import { StartSyncedFileProcessingUseCase } from 'src/domain/knowledge-base-sync/application/use-cases/start-synced-file-processing/start-synced-file-processing.use-case';
import {
  ProcessingDeferredError,
  type DocumentToProcess,
} from 'src/domain/sources/application/models/document-to-process.model';
import { PauseSyncedLocationCommand } from 'src/domain/knowledge-base-sync/application/use-cases/pause-synced-location/pause-synced-location.command';
import { PauseSyncedLocationUseCase } from 'src/domain/knowledge-base-sync/application/use-cases/pause-synced-location/pause-synced-location.use-case';
import { mayPauseForOutage } from 'src/domain/knowledge-base-sync/domain/sync-schedule';
import { SyncedLocationPauseReason } from 'src/domain/knowledge-base-sync/domain/synced-location-pause-reason.enum';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import {
  classifySourceJobFailure,
  documentRetryDelayMs,
} from 'src/domain/sources/application/models/document-job-retry.model';
import { ProcessDocumentCommand } from 'src/domain/sources/application/use-cases/process-document/process-document.command';
import { ProcessDocumentUseCase } from 'src/domain/sources/application/use-cases/process-document/process-document.use-case';
import { ReindexSourceIfModelChangedCommand } from 'src/domain/sources/application/use-cases/reindex-source-if-model-changed/reindex-source-if-model-changed.command';
import { ReindexSourceIfModelChangedUseCase } from 'src/domain/sources/application/use-cases/reindex-source-if-model-changed/reindex-source-if-model-changed.use-case';
import { observeJob } from 'src/common/queue/job-telemetry';
import { AdmitOrgProcessingQuery } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.query';
import { AdmitOrgProcessingUseCase } from 'src/iam/orgs/application/use-cases/admit-org-processing/admit-org-processing.use-case';
import { KNOWLEDGE_BASE_SYNC_QUEUE } from './knowledge-base-sync.constants';
import { SyncRunner } from './sync-runner';

/**
 * The worker of the sync queue. Processes synced files on their own queue,
 * with the document pipeline of uploads, so uploads never wait behind a
 * sync; location runs and the sweep queueing them go to `SyncRunner`. A job
 * reads its version of the file into a hidden replacement of the file's
 * document, runs the pipeline on it and then settles the version. While its
 * location is paused, the job waits until the pause ends; a throttling
 * source system, a provider outage (OCR, embeddings, the source system) or
 * the organization's used-up credits pause the location and delay the job,
 * without spending an attempt or failing the file. Paid calls are billed to
 * the organization as document processing.
 */
@Processor(KNOWLEDGE_BASE_SYNC_QUEUE, {
  concurrency: ingestionConcurrency('sync'),
  settings: {
    backoffStrategy: (attemptsMade, _type, error) =>
      documentRetryDelayMs(attemptsMade, error),
  },
})
export class SyncedFileProcessingConsumer extends WorkerHost {
  private readonly logger = new Logger(SyncedFileProcessingConsumer.name);

  constructor(
    private readonly contextService: ContextService,
    private readonly admitOrgProcessing: AdmitOrgProcessingUseCase,
    private readonly startProcessing: StartSyncedFileProcessingUseCase,
    private readonly completeProcessing: CompleteSyncedFileProcessingUseCase,
    private readonly failProcessing: FailSyncedFileProcessingUseCase,
    private readonly processDocument: ProcessDocumentUseCase,
    private readonly reindexIfModelChanged: ReindexSourceIfModelChangedUseCase,
    private readonly pauseLocation: PauseSyncedLocationUseCase,
    private readonly runner: SyncRunner,
  ) {
    super();
  }

  async process(job: Job<SyncedFileJobData>, token?: string): Promise<void> {
    if (this.runner.handles(job)) return this.runner.process(job, token);
    this.logger.log(
      { jobId: job.id, syncedFileId: job.data.syncedFileId },
      'Processing synced file',
    );
    const retryAt = await observeJob(job, () =>
      this.contextService.run(() => this.processFile(job)),
    );
    // Delayed without spending an attempt, outside the telemetry, which
    // would count it as a failure.
    if (retryAt) {
      await job.moveToDelayed(retryAt.getTime(), token);
      throw new DelayedError();
    }
  }

  /** When the job waits for a pause, the time it may run again. */
  private async processFile(job: Job<SyncedFileJobData>): Promise<Date | null> {
    // Synced files are processed without a user.
    this.contextService.set('orgId', job.data.orgId);
    if (
      !(await this.admitOrgProcessing.execute(
        new AdmitOrgProcessingQuery(job.data.orgId),
      ))
    ) {
      this.logger.warn({ jobId: job.id }, 'Organisation deleted');
      return null;
    }
    const started = await this.start(job);
    if (
      started?.outcome === StartSyncedFileProcessingOutcome.THROTTLED ||
      started?.outcome === StartSyncedFileProcessingOutcome.PAUSED
    )
      return started.retryAt;
    if (started?.outcome === StartSyncedFileProcessingOutcome.PROCESS)
      return this.runPipeline(job, started.document);
    return null;
  }

  /** `null` when reading the file failed; a retry or the failure follows. */
  private async start(
    job: Job<SyncedFileJobData>,
  ): Promise<StartSyncedFileProcessingResult | null> {
    try {
      return await this.startProcessing.execute(
        new StartSyncedFileProcessingCommand(job.data),
      );
    } catch (error) {
      const pausedUntil = await this.pauseFor(job, error);
      if (pausedUntil)
        return {
          outcome: StartSyncedFileProcessingOutcome.PAUSED,
          retryAt: pausedUntil,
        };
      this.logger.error(
        { jobId: job.id, err: error as Error },
        'Reading the synced file failed',
      );
      const { final, rethrow } = classifySourceJobFailure(job, error);
      if (final)
        await this.failProcessing.execute(
          new FailSyncedFileProcessingCommand(job.data, error),
        );
      if (rethrow) throw rethrow;
      return null;
    }
  }

  // The version is settled also when the pipeline hands back its final
  // failure; a replacement still PROCESSING waits for the retry or the end
  // of the pause.
  private async runPipeline(
    job: Job<SyncedFileJobData>,
    document: DocumentToProcess,
  ): Promise<Date | null> {
    try {
      // A sync runs without a user: its paid calls are the organization's,
      // and used-up credits pause the location instead of failing the file.
      const { failure } = await this.processDocument.execute(
        new ProcessDocumentCommand({
          job,
          document: {
            ...document,
            deferProviderOutages: mayPauseForOutage(job.data.pauses ?? 0),
            deferCreditExhaustion: true,
          },
          attribution: Attribution.organization(),
        }),
      );
      if (failure) throw failure;
      return null;
    } catch (error) {
      if (!(error instanceof ProcessingDeferredError)) throw error;
      const pausedUntil = await this.pauseFor(
        job,
        error.failure,
        document.sourceId,
      );
      // A retry follows as for any failure.
      if (!pausedUntil) throw error.failure;
      return pausedUntil;
    } finally {
      const indexed = await this.completeProcessing.execute(
        new CompleteSyncedFileProcessingCommand(job.data, document.sourceId),
      );
      if (indexed)
        await this.reindexIfModelChanged.execute(
          new ReindexSourceIfModelChangedCommand({
            sourceId: document.sourceId,
            orgId: job.data.orgId,
          }),
        );
    }
  }

  /**
   * `null` when the failure is neither a provider outage nor used-up credits
   * to pause for. Only outage pauses count toward the job's limit.
   */
  private async pauseFor(
    job: Job<SyncedFileJobData>,
    error: unknown,
    processingSourceId?: UUID,
  ): Promise<Date | null> {
    const pausesMade = job.data.pauses ?? 0;
    const pause = await this.pauseLocation.execute(
      new PauseSyncedLocationCommand({
        locationId: job.data.locationId,
        error,
        pausesMade,
        processingSourceId,
      }),
    );
    if (pause?.reason === SyncedLocationPauseReason.PROVIDER)
      await job.updateData({ ...job.data, pauses: pausesMade + 1 });
    return pause?.until ?? null;
  }
}
