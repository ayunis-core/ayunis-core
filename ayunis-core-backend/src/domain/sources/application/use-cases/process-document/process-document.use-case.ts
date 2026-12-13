import { ProcessingStoppedError } from 'src/common/types/processing-context';
import { toWellFormedText } from 'src/common/util/unicode-sanitizer';
import { ProcessingCheckpointService } from 'src/domain/sources/application/services/processing-checkpoint.service';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Job } from 'bullmq';
import type { UUID } from 'crypto';
import { SplitTextUseCase } from 'src/domain/rag/splitters/application/use-cases/split-text/split-text.use-case';
import { SplitTextCommand } from 'src/domain/rag/splitters/application/use-cases/split-text/split-text.command';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { SourceProcessingHelper } from 'src/domain/sources/application/services/source-processing-helper.service';
import { EarlyEmbeddingService } from 'src/domain/sources/application/services/early-embedding.service';
import { SOURCE_CHUNKING } from 'src/domain/sources/application/util/source-chunking.util';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { SplitterType } from 'src/domain/rag/splitters/domain/splitter-type.enum';
import { TextSource } from 'src/domain/sources/domain/sources/text-source.entity';
import {
  ProcessingDeferredError,
  type DocumentToProcess,
} from 'src/domain/sources/application/models/document-to-process.model';
import { findProviderOutage } from 'src/common/errors/find-provider-outage.helper';
import { TranscriptReadyEvent } from 'src/domain/sources/application/events/transcript-ready.event';
import { classifySourceJobFailure } from 'src/domain/sources/application/models/document-job-retry.model';
import type { ProcessingJobOutcome } from 'src/domain/sources/application/models/processing-job-outcome.model';
import { SourceProcessingHeartbeatService } from 'src/domain/sources/application/services/source-processing-heartbeat.service';
import { processingStage } from 'src/common/queue/job-telemetry';
import { cleanupMinioProcessingFile } from 'src/domain/sources/application/util/minio-processing-file.util';
import type { PreparedContentEmbeddings } from 'src/domain/rag/indexers/application/models/prepared-content-embeddings.model';
import { SourceTranscriptContentService } from 'src/domain/sources/application/services/source-transcript-content.service';
import {
  RecordingTranscriptExtractor,
  type ExtractedContent,
} from 'src/domain/sources/application/services/recording-transcript-extractor.service';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { isCreditExhaustion } from 'src/iam/quotas/application/quotas.errors';
import { processingBillingOf } from 'src/domain/sources/application/util/processing-billing.util';
import {
  ProcessingEmbeddingBilling,
  type ProcessingEmbeddingMeter,
} from 'src/domain/sources/application/services/processing-embedding-billing.service';
import { DocumentTextExtractor } from 'src/domain/sources/application/services/document-text-extractor.service';
import { ProcessDocumentCommand } from './process-document.command';

/** Whom an attempt's paid calls are billed to, and its embedding meter. */
interface AttemptBilling {
  billing?: Billing;
  meter?: ProcessingEmbeddingMeter;
}

/**
 * The document pipeline of a queue job: download, extract, chunk, index and
 * settle the source as READY, or as FAILED once no retry follows. Shared by
 * the queues whose jobs end in a document (uploads, synced files); the
 * caller sets up the job's context and admits its organisation first.
 */
@Injectable()
export class ProcessDocumentUseCase {
  private readonly logger = new Logger(ProcessDocumentUseCase.name);

  constructor(
    private readonly documentText: DocumentTextExtractor,
    private readonly splitTextUseCase: SplitTextUseCase,
    private readonly deleteObjectUseCase: DeleteObjectUseCase,
    private readonly sourceRepository: SourceRepository,
    private readonly helper: SourceProcessingHelper,
    private readonly heartbeat: SourceProcessingHeartbeatService,
    private readonly checkpoints: ProcessingCheckpointService,
    private readonly earlyEmbedding: EarlyEmbeddingService,
    private readonly recordingTranscripts: RecordingTranscriptExtractor,
    private readonly transcriptContent: SourceTranscriptContentService,
    private readonly embeddingBilling: ProcessingEmbeddingBilling,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute({
    job,
    document,
    attribution,
  }: ProcessDocumentCommand): Promise<ProcessingJobOutcome> {
    const { sourceId, orgId, minioPath } = document;
    // Uploaded and synced originals are released by the hourly sweep; only
    // legacy staged files are the consumer's to remove.
    const cleanupPath = document.retainFile ? null : minioPath;
    const billing = processingBillingOf(document, attribution);
    const meter = this.embeddingBilling.start(billing);

    try {
      if (!(await this.loadSourceOrSkip(sourceId, cleanupPath))) {
        await this.cleanupCheckpoints(orgId, sourceId);
        return { failure: null };
      }

      await this.processSource(job, document, { billing, meter }, cleanupPath);
      return { failure: null };
    } catch (error) {
      return { failure: await this.settle(job, document, cleanupPath, error) };
    } finally {
      // Embedding calls of an attempt that did not reach READY were paid for
      // as well.
      await meter?.recordRemaining();
    }
  }

  /** Settles a failed attempt and returns what the job must fail with. */
  private async settle(
    job: Job,
    document: DocumentToProcess,
    cleanupPath: string | null,
    error: unknown,
  ): Promise<Error | null> {
    const { sourceId, orgId } = document;
    if (error instanceof ProcessingStoppedError) {
      await this.cleanupMinioFile(cleanupPath);
      await this.cleanupCheckpoints(orgId, sourceId);
      return null;
    }
    if (isDeferred(document, error)) return new ProcessingDeferredError(error);
    this.logger.error(
      {
        sourceId,
        err: error as Error,
      },
      'Document processing failed',
    );

    const { final, rethrow } = classifySourceJobFailure(job, error);
    if (final) {
      await this.helper.markFailed(sourceId, error);
      await this.helper.cleanupIndex(sourceId);
      await this.cleanupMinioFile(cleanupPath);
      await this.cleanupCheckpoints(orgId, sourceId);
    }
    return rethrow;
  }

  private async processSource(
    job: Job,
    document: DocumentToProcess,
    attempt: AttemptBilling,
    cleanupPath: string | null,
  ): Promise<void> {
    const { sourceId, orgId } = document;
    const content = await this.heartbeat.run(sourceId, () =>
      this.downloadAndExtractText(job, document, attempt),
    );

    // Guard: re-check the source still exists and is PROCESSING
    // before writing content. Prevents resurrection of deleted sources.
    const source = await this.reloadIfStillProcessing(sourceId, cleanupPath);
    if (!source) {
      await this.cleanupCheckpoints(orgId, sourceId);
      return;
    }

    if (!(await this.updateSourceWithContent(source, content))) {
      await this.cleanupMinioFile(cleanupPath);
      await this.cleanupCheckpoints(orgId, sourceId);
      return;
    }
    const { chunks, precomputedEmbeddings } = content;
    await job.updateProgress({ stage: 'indexing' });
    await processingStage('document.indexing', () =>
      this.helper.index(sourceId, orgId, chunks, {
        precomputedEmbeddings,
        meter: attempt.meter,
      }),
    );
    await attempt.meter?.record();
    const ready = await this.markSourceReady(sourceId, cleanupPath);
    await this.cleanupCheckpoints(orgId, sourceId);
    if (ready) await this.helper.reindexIfModelChanged(sourceId, orgId);
    if (ready && document.keepTranscriptSegments) {
      await this.announceTranscript(document);
    }

    this.logger.log(
      {
        sourceId,
        chunks: chunks.length,
      },
      'Document processing complete',
    );
  }

  private async loadSourceOrSkip(
    sourceId: UUID,
    cleanupPath: string | null,
  ): Promise<TextSource | null> {
    const source = await this.sourceRepository.findById(sourceId);
    if (source?.status !== SourceStatus.PROCESSING) {
      this.logger.warn(
        { sourceId, found: !!source },
        'Source missing or no longer processing, skipping',
      );
      await this.cleanupMinioFile(cleanupPath);
      return null;
    }

    if (!(source instanceof TextSource)) {
      throw new Error(`Source ${sourceId} is not a TextSource`);
    }

    const processingStartedAt = new Date();
    const alive =
      await this.sourceRepository.refreshProcessingHeartbeat(sourceId);
    if (!alive) {
      this.logger.warn({ sourceId }, 'Source deleted mid-load, skipping');
      await this.cleanupMinioFile(cleanupPath);
      return null;
    }
    source.processingStartedAt = processingStartedAt;

    return source;
  }

  private async downloadAndExtractText(
    job: Job,
    document: DocumentToProcess,
    { billing, meter }: AttemptBilling,
  ): Promise<ExtractedContent> {
    const { fileName, orgId, sourceId } = document;
    await job.updateProgress({ stage: 'preparing' });
    const progress = (completed: number, unit?: 'pages' | 'parts') =>
      job.updateProgress({ stage: 'extracting', completed, unit });
    // A kept transcript is chunked by speaker turn, not by the text splitter
    // the early embeddings are computed for.
    if (document.keepTranscriptSegments)
      return this.recordingTranscripts.extract(
        document,
        this.checkpoints.create(orgId, sourceId, progress),
        billing,
      );
    const early = this.earlyEmbedding.start(orgId, meter);
    const context = this.checkpoints.create(
      orgId,
      sourceId,
      progress,
      (texts) => early.appendPages(texts),
    );
    let text: string;
    let precomputedEmbeddings: PreparedContentEmbeddings | undefined;
    try {
      // Table text reaches this point unfiltered, and Postgres rejects a NUL
      // character in a text column (AYC-1663).
      text = toWellFormedText(
        await this.documentText.extract(job, document, context, billing),
      );
    } finally {
      precomputedEmbeddings = await early.finish();
    }

    const splitResult = processingStage('document.splitting', () =>
      this.splitTextUseCase.execute(
        new SplitTextCommand(text, SplitterType.RECURSIVE, SOURCE_CHUNKING),
      ),
    );
    const chunks = splitResult.chunks.map(
      (chunk) =>
        new TextSourceContentChunk({
          content: chunk.text,
          meta: { fileName, ...chunk.metadata },
        }),
    );

    return { text, chunks, precomputedEmbeddings };
  }

  private async reloadIfStillProcessing(
    sourceId: UUID,
    cleanupPath: string | null,
  ): Promise<TextSource | null> {
    const source = await this.sourceRepository.findById(sourceId);
    if (source?.status !== SourceStatus.PROCESSING) {
      this.logger.warn(
        {
          sourceId,
          found: !!source,
        },
        'Source deleted or status changed mid-processing',
      );
      await this.cleanupMinioFile(cleanupPath);
      return null;
    }
    if (!(source instanceof TextSource)) {
      throw new Error(`Source ${sourceId} is not a TextSource`);
    }
    return source;
  }

  private async updateSourceWithContent(
    source: TextSource,
    { text, chunks, segments }: ExtractedContent,
  ): Promise<boolean> {
    if (segments)
      return this.transcriptContent.save(source, { text, chunks }, segments);
    return this.sourceRepository.saveProcessingTextSourceContent(source, {
      text,
      chunks,
    });
  }

  private async markSourceReady(
    sourceId: UUID,
    cleanupPath: string | null,
  ): Promise<boolean> {
    const updated = await this.sourceRepository.updateStatusConditionally(
      sourceId,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
    if (!updated) {
      this.logger.warn(
        { sourceId },
        'Conditional update to READY failed — source was deleted or status changed',
      );
      await this.helper.cleanupIndex(sourceId);
    }
    await this.cleanupMinioFile(cleanupPath);
    return updated;
  }

  // The source is READY whatever its listeners do, so their failures must not
  // fail (and retry) the processing job.
  private async announceTranscript({
    sourceId,
    orgId,
  }: DocumentToProcess): Promise<void> {
    try {
      await this.eventEmitter.emitAsync(
        TranscriptReadyEvent.EVENT_NAME,
        new TranscriptReadyEvent(sourceId, orgId),
      );
    } catch (error) {
      this.logger.error(
        { sourceId, err: error as Error },
        'Transcript ready listener failed',
      );
    }
  }

  private async cleanupCheckpoints(orgId: UUID, sourceId: UUID): Promise<void> {
    try {
      await this.checkpoints.cleanup(orgId, sourceId);
    } catch (error) {
      this.logger.warn(
        { err: error as Error, sourceId },
        'Failed to remove processing checkpoints',
      );
    }
  }

  private async cleanupMinioFile(cleanupPath: string | null): Promise<void> {
    if (cleanupPath === null) return;
    await cleanupMinioProcessingFile(
      this.deleteObjectUseCase,
      this.logger,
      cleanupPath,
    );
  }
}

function isDeferred(document: DocumentToProcess, error: unknown): boolean {
  if (document.deferProviderOutages && findProviderOutage(error)) return true;
  return !!document.deferCreditExhaustion && isCreditExhaustion(error);
}
