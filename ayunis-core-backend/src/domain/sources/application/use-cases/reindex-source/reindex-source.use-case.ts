import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { SourceReindexJobData } from 'src/domain/sources/application/ports/source-reindex-processing.port';
import { SourceReindexRepository } from 'src/domain/sources/application/ports/source-reindex.repository.port';
import { classifySourceProcessingError } from 'src/domain/sources/application/util/classify-source-processing-error.util';
import { isCreditExhaustion } from 'src/iam/quotas/application/quotas.errors';
import { SourceProcessingHelper } from 'src/domain/sources/application/services/source-processing-helper.service';
import { SourceReindexer } from 'src/domain/sources/application/services/source-reindexer.service';
import { SourceReindexScheduler } from 'src/domain/sources/application/services/source-reindex-scheduler.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { classifySourceJobFailure } from 'src/domain/sources/application/models/document-job-retry.model';
import type { ProcessingJobOutcome } from 'src/domain/sources/application/models/processing-job-outcome.model';
import { processingStage } from 'src/common/queue/job-telemetry';
import { ReindexSourceCommand } from './reindex-source.command';

const MAX_PASSES = 3;

/**
 * The re-index queue job of a source: re-embeds its stored chunks with the
 * org's current embedding model, or fails it once no retry follows. The
 * caller sets up the job's context and admits its organisation first.
 */
@Injectable()
export class ReindexSourceUseCase {
  private readonly logger = new Logger(ReindexSourceUseCase.name);

  constructor(
    private readonly reindexer: SourceReindexer,
    private readonly reindexRepository: SourceReindexRepository,
    private readonly helper: SourceProcessingHelper,
    private readonly scheduler: SourceReindexScheduler,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute({ job }: ReindexSourceCommand): Promise<ProcessingJobOutcome> {
    const { sourceId, orgId } = job.data;
    let attemptModelId: string | null = null;
    try {
      attemptModelId = await this.scheduler.currentModelId(orgId);
      await this.reindexUntilCurrent(job);
      return { failure: null };
    } catch (error) {
      if (isCreditExhaustion(error)) {
        // Not failed: a failed source is only re-embedded for the next
        // permitted model. It stays REINDEXING, and the stale-reindexing
        // sweep queues it again until credits are available.
        this.logger.warn(
          { sourceId, orgId },
          'Re-index waits for credits to be available',
        );
        return { failure: null };
      }
      this.logger.error({ sourceId, err: error as Error }, 'Re-index failed');
      const { final, rethrow } = classifySourceJobFailure(job, error);
      if (final) await this.settleFailure(job, error, attemptModelId);
      return { failure: rethrow };
    }
  }

  // The job id is the source id, so a source cannot be queued again while
  // its job runs: a model permitted meanwhile flags the source without a new
  // job, and the job takes another pass itself.
  private async reindexUntilCurrent(
    job: Job<SourceReindexJobData>,
  ): Promise<void> {
    const { sourceId, orgId } = job.data;
    for (let pass = 1; pass <= MAX_PASSES; pass++) {
      const outcome = await processingStage('reindex.indexing', () =>
        this.reindexer.reindex(sourceId, orgId),
      );
      this.logger.log({ sourceId, outcome, pass }, 'Re-index finished');
      if (outcome === 'skipped') return;
      if (!(await this.reindexRepository.isReindexing(sourceId))) return;
    }
  }

  // The stored text stays; without a recorded model the next permitted
  // embedding model picks the source up again. When another model was
  // permitted during the attempt, the source is not failed for the old one:
  // the next sweep queues it for the new one.
  private async settleFailure(
    job: Job<SourceReindexJobData>,
    error: unknown,
    attemptModelId: string | null,
  ): Promise<void> {
    const { sourceId, orgId } = job.data;
    const currentModelId = await this.scheduler.currentModelId(orgId);
    if (currentModelId && currentModelId !== attemptModelId) {
      await this.reindexRepository.deferReindex(sourceId);
      return;
    }
    const failed = await this.reindexRepository.failReindex(sourceId, {
      message: error instanceof Error ? error.message : 'Unknown error',
      code: classifySourceProcessingError(error),
    });
    if (failed) await this.helper.cleanupIndex(sourceId);
  }
}
