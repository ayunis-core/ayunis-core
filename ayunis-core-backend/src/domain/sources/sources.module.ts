import { GetSourceProcessingProgressUseCase } from 'src/domain/sources/application/use-cases/get-source-processing-progress/get-source-processing-progress.use-case';
import { SourceProcessingProgressPort } from 'src/domain/sources/application/ports/source-processing-progress.port';
import { SourceProcessingProgressAdapter } from 'src/domain/sources/infrastructure/queue/source-processing-progress.adapter';
import { BullModule } from '@nestjs/bullmq';
import { OrgProcessingDeletionListener } from 'src/domain/sources/infrastructure/queue/org-deletion-requested.listener';
import { DOCUMENT_PROCESSING_QUEUE } from 'src/domain/sources/infrastructure/queue/document-processing.constants';
import { DATA_SOURCE_PROCESSING_QUEUE } from 'src/domain/sources/infrastructure/queue/data-source-processing.constants';
import { URL_CRAWL_QUEUE } from 'src/domain/sources/infrastructure/queue/url-crawl.constants';
import { SOURCE_REINDEX_QUEUE } from 'src/domain/sources/infrastructure/queue/source-reindex.constants';
import { SourceReindexModule } from './infrastructure/queue/source-reindex.module';
import { FlagStaleSourcesUseCase } from './application/use-cases/flag-stale-sources/flag-stale-sources.use-case';
import { SweepStaleReindexingUseCase } from './application/use-cases/sweep-stale-reindexing/sweep-stale-reindexing.use-case';
import { EmbeddingModelPermittedListener } from './application/listeners/embedding-model-permitted.listener';
import { EmbeddingModelVectorFieldsChangingListener } from './application/listeners/embedding-model-vector-fields-changing.listener';
import { StaleReindexingSweepTask } from './infrastructure/tasks/stale-reindexing-sweep.task';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import sourceUploadConfig from 'src/config/source-upload.config';
import transcriptionConfig from 'src/config/transcription.config';
import { LocalSourceRepositoryModule } from './infrastructure/persistence/local/local-source-repository.module';
import { ModelsModule } from 'src/domain/models/models.module';
import { SplitterModule } from 'src/domain/rag/splitters/splitter.module';
import { RetrieverModule } from 'src/domain/retrievers/retriever.module';
import { IndexersModule } from 'src/domain/rag/indexers/indexers.module';
import { StorageModule } from 'src/domain/storage/storage.module';
import { SourceUploadStorageCleanupService } from './application/services/source-upload-storage-cleanup.service';
import { SweepOrphanedSourcesUseCase } from './application/use-cases/sweep-orphaned-sources/sweep-orphaned-sources.use-case';
import { OrphanedSourcesSweepTask } from './infrastructure/tasks/orphaned-sources-sweep.task';
import { SweepUnreferencedOriginalsUseCase } from './application/use-cases/sweep-unreferenced-originals/sweep-unreferenced-originals.use-case';
import { UnreferencedOriginalsSweepTask } from './infrastructure/tasks/unreferenced-originals-sweep.task';
import { ReleaseProcessedOriginalsUseCase } from './application/use-cases/release-processed-originals/release-processed-originals.use-case';
import { ProcessedOriginalsReleaseTask } from './infrastructure/tasks/processed-originals-release.task';
import { DocumentProcessingModule } from './infrastructure/queue/document-processing.module';
import { DataSourceProcessingModule } from './infrastructure/queue/data-source-processing.module';
import { SpreadsheetParsingModule } from 'src/domain/sources/infrastructure/adapters/parsing/spreadsheet-parsing.module';

// Import all use cases
import { GetTextSourceByIdUseCase } from './application/use-cases/get-text-source-by-id/get-text-source-by-id.use-case';
import { GetSourceByIdUseCase } from './application/use-cases/get-source-by-id/get-source-by-id.use-case';
import { DeleteSourceUseCase } from './application/use-cases/delete-source/delete-source.use-case';
import { DeleteSourcesUseCase } from './application/use-cases/delete-sources/delete-sources.use-case';
import { DeleteFailedKnowledgeBaseSourcesUseCase } from './application/use-cases/delete-failed-knowledge-base-sources/delete-failed-knowledge-base-sources.use-case';
import { CleanupSourceProcessingUseCase } from './application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { QueryTextSourceUseCase } from './application/use-cases/query-text-source/query-text-source.use-case';
import { CreateDataSourceUseCase } from './application/use-cases/create-data-source/create-data-source.use-case';
import { GetSourcesByIdsUseCase } from './application/use-cases/get-sources-by-ids/get-sources-by-ids.use-case';
import { FindContentChunksByIdsUseCase } from './application/use-cases/find-content-chunks-by-ids/find-content-chunks-by-ids.use-case';
import { ExtractTextLinesUseCase } from './application/use-cases/extract-text-lines/extract-text-lines.use-case';
import { GetSourcesByKnowledgeBaseIdUseCase } from './application/use-cases/get-sources-by-knowledge-base-id/get-sources-by-knowledge-base-id.use-case';
import { CreateProcessingSourceUseCase } from './application/use-cases/create-processing-source/create-processing-source.use-case';
import { MarkSourceFailedUseCase } from './application/use-cases/mark-source-failed/mark-source-failed.use-case';
import { EnqueueDocumentProcessingUseCase } from './application/use-cases/enqueue-document-processing/enqueue-document-processing.use-case';
import { StartDocumentProcessingUseCase } from './application/use-cases/start-document-processing/start-document-processing.use-case';
import { StartDataSourceProcessingUseCase } from './application/use-cases/start-data-source-processing/start-data-source-processing.use-case';
import { EnqueueDataSourceProcessingUseCase } from './application/use-cases/enqueue-data-source-processing/enqueue-data-source-processing.use-case';
import { FindUnreferencedSourceIdsUseCase } from './application/use-cases/find-unreferenced-source-ids/find-unreferenced-source-ids.use-case';
import { HasIndexedSourceInOrgsUseCase } from './application/use-cases/has-indexed-source-in-orgs/has-indexed-source-in-orgs.use-case';
import { DeleteUnreferencedSourcesUseCase } from './application/use-cases/delete-unreferenced-sources/delete-unreferenced-sources.use-case';
import { FindSourceCitationTargetUseCase } from './application/use-cases/find-source-citation-target/find-source-citation-target.use-case';
import { CreateSourceUploadSessionUseCase } from './application/use-cases/create-source-upload-session/create-source-upload-session.use-case';
import { SignSourceUploadRequestUseCase } from './application/use-cases/sign-source-upload-request/sign-source-upload-request.use-case';
import { AbortSourceUploadUseCase } from './application/use-cases/abort-source-upload/abort-source-upload.use-case';
import { CompleteSourceUploadUseCase } from './application/use-cases/complete-source-upload/complete-source-upload.use-case';
import { SweepSourceUploadSessionsUseCase } from './application/use-cases/sweep-source-upload-sessions/sweep-source-upload-sessions.use-case';
import { SourceUploadSessionAccessService } from './application/services/source-upload-session-access.service';
import { SourceUploadQueueingService } from './application/services/source-upload-queueing.service';
import { SourceUploadSweepTask } from './infrastructure/tasks/source-upload-sweep.task';
import { StaleProcessingCleanupTask } from './infrastructure/tasks/stale-processing-cleanup.task';
import { GetSourceTranscriptSegmentsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-segments/get-source-transcript-segments.use-case';
import { GetSourceTranscriptTurnsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-turns/get-source-transcript-turns.use-case';
import { IndexTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.use-case';
import { ReplaceTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/replace-transcript-summary/replace-transcript-summary.use-case';
import { DeleteTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/delete-transcript-summary/delete-transcript-summary.use-case';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { SourceUploadsController } from './presenters/http/source-uploads.controller';
import { CheckSourceFileAcceptanceUseCase } from './application/use-cases/check-source-file-acceptance/check-source-file-acceptance.use-case';
import { CreateProcessingFileSourcesUseCase } from './application/use-cases/create-processing-file-sources/create-processing-file-sources.use-case';
import { RenameSourcesUseCase } from './application/use-cases/rename-sources/rename-sources.use-case';
import { LockSourcesUseCase } from './application/use-cases/lock-sources/lock-sources.use-case';
import { CreateReplacementSourceUseCase } from './application/use-cases/create-replacement-source/create-replacement-source.use-case';
import { PauseSourceProcessingUseCase } from './application/use-cases/pause-source-processing/pause-source-processing.use-case';
import { SwapInReplacementSourceUseCase } from './application/use-cases/swap-in-replacement-source/swap-in-replacement-source.use-case';
import { ClassifySourceProcessingErrorUseCase } from './application/use-cases/classify-source-processing-error/classify-source-processing-error.use-case';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { EmbeddingsModule } from 'src/domain/rag/embeddings/embeddings.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { EmbeddingReadinessService } from './application/services/embedding-readiness.service';

const SOURCE_UPLOAD_USE_CASES = [
  CreateSourceUploadSessionUseCase,
  SignSourceUploadRequestUseCase,
  AbortSourceUploadUseCase,
  CompleteSourceUploadUseCase,
  SweepSourceUploadSessionsUseCase,
];

@Module({
  imports: [
    // The upload-session cap for recordings comes from the transcription config.
    ConfigModule.forFeature(transcriptionConfig),
    ConfigModule.forFeature(sourceUploadConfig),
    BullModule.registerQueue(
      ...[
        DOCUMENT_PROCESSING_QUEUE,
        DATA_SOURCE_PROCESSING_QUEUE,
        // Nothing enqueues crawls any more, but completed jobs from <= v2.89.0
        // stay retained; organisation deletion must still purge them until
        // the queue is drained in every environment.
        URL_CRAWL_QUEUE,
        SOURCE_REINDEX_QUEUE,
      ].map((name) => ({ name })),
    ),
    LocalSourceRepositoryModule,
    RetrieverModule,
    SplitterModule,
    IndexersModule,
    StorageModule,
    DocumentProcessingModule,
    DataSourceProcessingModule,
    SourceReindexModule,
    SpreadsheetParsingModule,
    OrgsModule,
    EmbeddingsModule,
    ModelsModule,
    QuotasModule,
  ],
  controllers: [SourceUploadsController],
  providers: [
    EmbeddingReadinessService,
    GetSourceProcessingProgressUseCase,
    {
      provide: SourceProcessingProgressPort,
      useClass: SourceProcessingProgressAdapter,
    },
    SourceUploadStorageCleanupService,
    SweepOrphanedSourcesUseCase,
    OrphanedSourcesSweepTask,
    SweepUnreferencedOriginalsUseCase,
    UnreferencedOriginalsSweepTask,
    ReleaseProcessedOriginalsUseCase,
    ProcessedOriginalsReleaseTask,
    OrgProcessingDeletionListener,
    SourceUploadSessionAccessService,
    SourceUploadQueueingService,
    SourceUploadSweepTask,
    StaleProcessingCleanupTask,
    FlagStaleSourcesUseCase,
    SweepStaleReindexingUseCase,
    EmbeddingModelPermittedListener,
    EmbeddingModelVectorFieldsChangingListener,
    StaleReindexingSweepTask,
    ...SOURCE_UPLOAD_USE_CASES,
    GetTextSourceByIdUseCase,
    GetSourceByIdUseCase,
    DeleteSourceUseCase,
    DeleteSourcesUseCase,
    DeleteFailedKnowledgeBaseSourcesUseCase,
    CleanupSourceProcessingUseCase,
    CreateDataSourceUseCase,
    GetSourcesByIdsUseCase,
    QueryTextSourceUseCase,
    FindContentChunksByIdsUseCase,
    FindSourceCitationTargetUseCase,
    ExtractTextLinesUseCase,
    GetSourcesByKnowledgeBaseIdUseCase,
    GetSourceTranscriptSegmentsUseCase,
    GetSourceTranscriptTurnsUseCase,
    IndexTranscriptSummaryUseCase,
    ReplaceTranscriptSummaryUseCase,
    DeleteTranscriptSummaryUseCase,
    TranscriptSummaryIndexer,
    CreateProcessingSourceUseCase,
    MarkSourceFailedUseCase,
    EnqueueDocumentProcessingUseCase,
    StartDocumentProcessingUseCase,
    StartDataSourceProcessingUseCase,
    EnqueueDataSourceProcessingUseCase,
    FindUnreferencedSourceIdsUseCase,
    HasIndexedSourceInOrgsUseCase,
    DeleteUnreferencedSourcesUseCase,
    CheckSourceFileAcceptanceUseCase,
    CreateProcessingFileSourcesUseCase,
    RenameSourcesUseCase,
    LockSourcesUseCase,
    CreateReplacementSourceUseCase,
    PauseSourceProcessingUseCase,
    SwapInReplacementSourceUseCase,
    ClassifySourceProcessingErrorUseCase,
  ],
  exports: [
    GetSourceProcessingProgressUseCase,
    GetTextSourceByIdUseCase,
    GetSourceByIdUseCase,
    DeleteSourceUseCase,
    DeleteSourcesUseCase,
    DeleteFailedKnowledgeBaseSourcesUseCase,
    CleanupSourceProcessingUseCase,
    CreateDataSourceUseCase,
    GetSourcesByIdsUseCase,
    QueryTextSourceUseCase,
    FindContentChunksByIdsUseCase,
    FindSourceCitationTargetUseCase,
    ExtractTextLinesUseCase,
    GetSourcesByKnowledgeBaseIdUseCase,
    GetSourceTranscriptSegmentsUseCase,
    GetSourceTranscriptTurnsUseCase,
    IndexTranscriptSummaryUseCase,
    ReplaceTranscriptSummaryUseCase,
    DeleteTranscriptSummaryUseCase,
    CreateProcessingSourceUseCase,
    MarkSourceFailedUseCase,
    EnqueueDocumentProcessingUseCase,
    StartDocumentProcessingUseCase,
    StartDataSourceProcessingUseCase,
    EnqueueDataSourceProcessingUseCase,
    FindUnreferencedSourceIdsUseCase,
    DeleteUnreferencedSourcesUseCase,
    CreateSourceUploadSessionUseCase,
    CompleteSourceUploadUseCase,
    CheckSourceFileAcceptanceUseCase,
    CreateProcessingFileSourcesUseCase,
    RenameSourcesUseCase,
    LockSourcesUseCase,
    CreateReplacementSourceUseCase,
    PauseSourceProcessingUseCase,
    SwapInReplacementSourceUseCase,
    ClassifySourceProcessingErrorUseCase,
  ],
})
export class SourcesModule {}
