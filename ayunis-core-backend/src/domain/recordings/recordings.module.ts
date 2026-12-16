import { forwardRef, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ContextModule } from 'src/common/context/context.module';
import { TokenCounterModule } from 'src/common/token-counter/token-counter.module';
import transcriptionConfig from 'src/config/transcription.config';
import { ModelsModule } from 'src/domain/models/models.module';
import { IndexersModule } from 'src/domain/rag/indexers/indexers.module';
import { RecordingTemplatesModule } from 'src/domain/recording-templates/recording-templates.module';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { UsersModule } from 'src/iam/users/users.module';
import { RecordingsOrgDeletionRequestedListener } from './application/listeners/org-deletion-requested.listener';
import { RecordingsTeamDeletionRequestedListener } from './application/listeners/team-deletion-requested.listener';
import { RecordingsUserDeletionRequestedListener } from './application/listeners/user-deletion-requested.listener';
import { RecordingsWorkspaceDeletionRequestedListener } from './application/listeners/workspace-deletion-requested.listener';
import { RecordingAccessService } from './application/services/recording-access.service';
import { RecordingCleanupService } from './application/services/recording-cleanup.service';
import { RecordingDetailsService } from './application/services/recording-details.service';
import { RecordingModelCaller } from './application/services/recording-model-caller.service';
import { RecordingSpeakerSuggester } from './application/services/recording-speaker-suggester.service';
import { RecordingSpeakersService } from './application/services/recording-speakers.service';
import { SearchableRecordingsService } from './application/services/searchable-recordings.service';
import { RecordingSummaryScheduler } from './application/services/recording-summary-scheduler.service';
import { RecordingSummaryTemplateService } from './application/services/recording-summary-template.service';
import { RecordingSummaryWriter } from './application/services/recording-summary-writer.service';
import { FailRecordingSummaryUseCase } from './application/use-cases/fail-recording-summary/fail-recording-summary.use-case';
import { GenerateRecordingSummaryUseCase } from './application/use-cases/generate-recording-summary/generate-recording-summary.use-case';
import { GetRecordingSummaryUseCase } from './application/use-cases/get-recording-summary/get-recording-summary.use-case';
import { RetryRecordingSummaryUseCase } from './application/use-cases/retry-recording-summary/retry-recording-summary.use-case';
import { AddRecordingSummaryUseCase } from './application/use-cases/add-recording-summary/add-recording-summary.use-case';
import { DeleteRecordingSummaryUseCase } from './application/use-cases/delete-recording-summary/delete-recording-summary.use-case';
import { CompleteRecordingUploadUseCase } from './application/use-cases/complete-recording-upload/complete-recording-upload.use-case';
import { CreateRecordingUploadUseCase } from './application/use-cases/create-recording-upload/create-recording-upload.use-case';
import { GetRecordingTranscriptUseCase } from './application/use-cases/get-recording-transcript/get-recording-transcript.use-case';
import { ChangeRecordingOwnerUseCase } from './application/use-cases/change-recording-owner/change-recording-owner.use-case';
import { CreateRecordingUseCase } from './application/use-cases/create-recording/create-recording.use-case';
import { DeleteRecordingUseCase } from './application/use-cases/delete-recording/delete-recording.use-case';
import { FindRecordingUseCase } from './application/use-cases/find-recording/find-recording.use-case';
import { FindCitedRecordingUseCase } from './application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { FindCitedRecordingContentUseCase } from './application/use-cases/find-cited-recording-content/find-cited-recording-content.use-case';
import { ExportRecordingSummaryUseCase } from './application/use-cases/export-recording-summary/export-recording-summary.use-case';
import { DocumentsModule } from 'src/domain/documents/documents.module';
import { EditRecordingSummaryUseCase } from './application/use-cases/edit-recording-summary/edit-recording-summary.use-case';
import { GetRecordingChatContextUseCase } from './application/use-cases/get-recording-chat-context/get-recording-chat-context.use-case';
import { SearchRecordingsUseCase } from './application/use-cases/search-recordings/search-recordings.use-case';
import { ListSearchableRecordingsUseCase } from './application/use-cases/list-searchable-recordings/list-searchable-recordings.use-case';
import { ListRecordingTurnsUseCase } from './application/use-cases/list-recording-turns/list-recording-turns.use-case';
import { ListRecordingsUseCase } from './application/use-cases/list-recordings/list-recordings.use-case';
import { RenameRecordingUseCase } from './application/use-cases/rename-recording/rename-recording.use-case';
import { RenameRecordingSpeakerUseCase } from './application/use-cases/rename-recording-speaker/rename-recording-speaker.use-case';
import { LocalRecordingRepositoryModule } from './infrastructure/persistence/local/local-recording-repository.module';
import { RecordingSummaryConsumer } from './infrastructure/queue/recording-summary.consumer';
import { RecordingSummaryQueueModule } from './infrastructure/queue/recording-summary-queue.module';
import { RecordingDtoMapper } from './presenters/http/mappers/recording-dto.mapper';
import { RecordingsController } from './presenters/http/recordings.controller';
import { RecordingUploadsController } from './presenters/http/recording-uploads.controller';
import { RecordingSummaryController } from './presenters/http/recording-summary.controller';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';

@Module({
  imports: [
    // Uploads are capped by AUDIO_MAX_UPLOAD_BYTES.
    ConfigModule.forFeature(transcriptionConfig),
    LocalRecordingRepositoryModule,
    RecordingSummaryQueueModule,
    SourcesModule,
    IndexersModule,
    ModelsModule,
    QuotasModule,
    TokenCounterModule,
    ContextModule,
    PermissionsModule,
    TeamsApplicationModule,
    UsersModule,
    forwardRef(() => WorkspacesModule), // Recordings → Workspaces → Threads → Recordings (circular)
    forwardRef(() => RecordingTemplatesModule), // Recordings → Templates → Workspaces → Threads → Recordings (circular)
    DocumentsModule,
    FeatureFlagsModule,
  ],
  providers: [
    RecordingAccessService,
    RecordingCleanupService,
    RecordingDetailsService,
    RecordingSpeakersService,
    SearchableRecordingsService,
    CreateRecordingUseCase,
    ListRecordingsUseCase,
    FindRecordingUseCase,
    RenameRecordingUseCase,
    RenameRecordingSpeakerUseCase,
    ChangeRecordingOwnerUseCase,
    DeleteRecordingUseCase,
    CreateRecordingUploadUseCase,
    CompleteRecordingUploadUseCase,
    GetRecordingTranscriptUseCase,
    RecordingSummaryScheduler,
    RecordingSummaryTemplateService,
    RecordingSummaryWriter,
    RecordingModelCaller,
    RecordingSpeakerSuggester,
    RetryRecordingSummaryUseCase,
    AddRecordingSummaryUseCase,
    DeleteRecordingSummaryUseCase,
    GenerateRecordingSummaryUseCase,
    FailRecordingSummaryUseCase,
    GetRecordingSummaryUseCase,
    SearchRecordingsUseCase,
    ListSearchableRecordingsUseCase,
    ListRecordingTurnsUseCase,
    FindCitedRecordingUseCase,
    FindCitedRecordingContentUseCase,
    GetRecordingChatContextUseCase,
    EditRecordingSummaryUseCase,
    ExportRecordingSummaryUseCase,
    RecordingSummaryConsumer,
    RecordingDtoMapper,
    RecordingsUserDeletionRequestedListener,
    RecordingsTeamDeletionRequestedListener,
    RecordingsWorkspaceDeletionRequestedListener,
    RecordingsOrgDeletionRequestedListener,
  ],
  controllers: [
    RecordingsController,
    RecordingUploadsController,
    RecordingSummaryController,
  ],
  exports: [
    SearchRecordingsUseCase,
    ListSearchableRecordingsUseCase,
    ListRecordingTurnsUseCase,
    FindCitedRecordingUseCase,
    FindCitedRecordingContentUseCase,
    GetRecordingChatContextUseCase,
  ],
})
export class RecordingsModule {}
