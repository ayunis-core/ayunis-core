import { GetThreadSourceProgressUseCase } from 'src/domain/threads/application/use-cases/get-thread-source-progress/get-thread-source-progress.use-case';
import { forwardRef, Module } from '@nestjs/common';
import { ThreadsController } from './presenters/http/threads.controller';
import { ThreadSourcesController } from './presenters/http/thread-sources.controller';
import { ThreadKnowledgeBasesController } from './presenters/http/thread-knowledge-bases.controller';
import { ThreadMcpIntegrationsController } from './presenters/http/thread-mcp-integrations.controller';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { GeneratedImagesRepository } from 'src/domain/threads/application/ports/generated-images.repository.port';
import { ThreadCompactionsRepository } from 'src/domain/threads/application/ports/thread-compactions.repository.port';
import { LocalThreadsRepositoryModule } from './infrastructure/persistence/local/local-threads-repository.module';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { ModelsModule } from 'src/domain/models/models.module';
import { SourceDtoMapper } from './presenters/http/mappers/source.mapper';
import { GetThreadDtoMapper } from './presenters/http/mappers/get-thread.mapper';
import { MessageDtoMapper } from './presenters/http/mappers/message.mapper';
import { PiiMaskDtoMapper } from 'src/domain/thread-pii-masks/presenters/http/mappers/pii-mask.mapper';

// Import all use cases
import { CreateThreadUseCase } from './application/use-cases/create-thread/create-thread.use-case';
import { FindThreadUseCase } from './application/use-cases/find-thread/find-thread.use-case';
import { FindThreadContextRefsUseCase } from './application/use-cases/find-thread-context-refs/find-thread-context-refs.use-case';
import { FindThreadCitationContextUseCase } from './application/use-cases/find-thread-citation-context/find-thread-citation-context.use-case';
import { FindAllThreadsUseCase } from './application/use-cases/find-all-threads/find-all-threads.use-case';
import { HasThreadsUseCase } from './application/use-cases/has-threads/has-threads.use-case';
import { FindThreadsByIdsUseCase } from './application/use-cases/find-threads-by-ids/find-threads-by-ids.use-case';
import { FindPastChatsUseCase } from './application/use-cases/find-past-chats/find-past-chats.use-case';
import { FindPastChatUseCase } from './application/use-cases/find-past-chat/find-past-chat.use-case';
import { GrepPastMessagesUseCase } from './application/use-cases/grep-past-messages/grep-past-messages.use-case';
import { DeleteThreadUseCase } from './application/use-cases/delete-thread/delete-thread.use-case';
import { DeleteExpiredThreadUseCase } from './application/use-cases/delete-expired-thread/delete-expired-thread.use-case';
import { ThreadDeletionService } from './application/services/thread-deletion.service';
import { AddMessageToThreadUseCase } from './application/use-cases/add-message-to-thread/add-message-to-thread.use-case';
import { AddSourceToThreadUseCase } from './application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import { AddFileSourceToThreadUseCase } from './application/use-cases/add-file-source-to-thread/add-file-source-to-thread.use-case';
import { CreateThreadSourceUploadUseCase } from './application/use-cases/create-thread-source-upload/create-thread-source-upload.use-case';
import { CompleteThreadSourceUploadUseCase } from './application/use-cases/complete-thread-source-upload/complete-thread-source-upload.use-case';
import { RemoveSourceFromThreadUseCase } from './application/use-cases/remove-source-from-thread/remove-source-from-thread.use-case';
import { GetThreadSourcesUseCase } from './application/use-cases/get-thread-sources/get-thread-sources.use-case';
import { ResolveThreadFileUseCase } from './application/use-cases/resolve-thread-file/resolve-thread-file.use-case';
import { UpdateThreadTitleUseCase } from './application/use-cases/update-thread-title/update-thread-title.use-case';
import { AddLoadedCapabilitiesToThreadUseCase } from './application/use-cases/add-loaded-capabilities-to-thread/add-loaded-capabilities-to-thread.use-case';
import { AttachEnvironmentToThreadUseCase } from 'src/domain/threads/application/use-cases/attach-environment-to-thread/attach-environment-to-thread.use-case';
import { AssignThreadToWorkspaceUseCase } from './application/use-cases/assign-thread-to-workspace/assign-thread-to-workspace.use-case';
import { GenerateAndSetThreadTitleUseCase } from './application/use-cases/generate-and-set-thread-title/generate-and-set-thread-title.use-case';
import { LocalThreadsRepository } from './infrastructure/persistence/local/local-threads.repository';
import { LocalGeneratedImagesRepository } from './infrastructure/persistence/local/local-generated-images.repository';
import { LocalThreadCompactionsRepository } from './infrastructure/persistence/local/local-thread-compactions.repository';
import { AppendThreadCompactionUseCase } from './application/use-cases/append-thread-compaction/append-thread-compaction.use-case';
import { InvalidateHistoryFromMessageUseCase } from './application/use-cases/invalidate-history-from-message/invalidate-history-from-message.use-case';
import { UpdateThreadContextTokensUseCase } from './application/use-cases/update-thread-context-tokens/update-thread-context-tokens.use-case';
import { GetThreadsDtoMapper } from './presenters/http/mappers/get-threads.mapper';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { ReplaceModelWithUserDefaultUseCase } from './application/use-cases/replace-model-with-user-default/replace-model-with-user-default.use-case';
import { FindAllThreadsByOrgWithSourcesUseCase } from './application/use-cases/find-all-threads-by-org-with-sources/find-all-threads-by-org-with-sources.use-case';
import { AddMcpIntegrationToThreadUseCase } from './application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.use-case';
import { RemoveMcpIntegrationFromThreadUseCase } from './application/use-cases/remove-mcp-integration-from-thread/remove-mcp-integration-from-thread.use-case';
import { AddKnowledgeBaseToThreadUseCase } from './application/use-cases/add-knowledge-base-to-thread/add-knowledge-base-to-thread.use-case';
import { RemoveKnowledgeBaseFromThreadUseCase } from './application/use-cases/remove-knowledge-base-from-thread/remove-knowledge-base-from-thread.use-case';
import { RemoveSkillSourcesFromThreadsUseCase } from './application/use-cases/remove-skill-sources-from-threads/remove-skill-sources-from-threads.use-case';
import { RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase } from './application/use-cases/remove-knowledge-base-assignments-by-origin-skill/remove-knowledge-base-assignments-by-origin-skill.use-case';
import { RemoveDirectKnowledgeBaseFromThreadsUseCase } from './application/use-cases/remove-direct-knowledge-base-from-threads/remove-direct-knowledge-base-from-threads.use-case';
import { SaveGeneratedImageUseCase } from './application/use-cases/save-generated-image/save-generated-image.use-case';
import { DownloadGeneratedImageUseCase } from './application/use-cases/download-generated-image/download-generated-image.use-case';
import { GeneratedImagesController } from './presenters/http/generated-images.controller';
import { DownloadMessageImageUseCase } from './application/use-cases/download-message-image/download-message-image.use-case';
import { DownloadReferenceImagesUseCase } from './application/use-cases/download-reference-images/download-reference-images.use-case';
import { ThreadMessagesController } from './presenters/http/thread-messages.controller';
import { ThreadActivityListener } from './application/listeners/thread-activity.listener';
import { ThreadsUserDeletionRequestedListener } from './application/listeners/user-deletion-requested.listener';
import { ThreadsWorkspaceDeletionRequestedListener } from './application/listeners/workspace-deletion-requested.listener';
import { PermittedLanguageModelDeletingListener } from './application/listeners/permitted-language-model-deleting.listener';
import { RecordThreadActivityUseCase } from './application/use-cases/record-thread-activity/record-thread-activity.use-case';
import { FindExpiredThreadRefsByOrgUseCase } from './application/use-cases/find-expired-thread-refs-by-org/find-expired-thread-refs-by-org.use-case';
import { CleanupStaleThreadSourcesUseCase } from './application/use-cases/cleanup-stale-thread-sources/cleanup-stale-thread-sources.use-case';
import { StaleThreadSourcesCleanupTask } from './infrastructure/tasks/stale-thread-sources-cleanup.task';
import { KnowledgeBasesModule } from 'src/domain/knowledge-bases/knowledge-bases.module';
import { StorageModule } from 'src/domain/storage/storage.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { FavoritesModule } from 'src/domain/favorites/favorites.module';
import { MessagesModule } from 'src/domain/messages/messages.module';
import { ThreadPiiMasksModule } from 'src/domain/thread-pii-masks/thread-pii-masks.module';
import { McpModule } from 'src/domain/mcp/mcp.module';
import { ReleaseNotesModule } from 'src/domain/release-notes/release-notes.module';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { RecordingsModule } from 'src/domain/recordings/recordings.module';
@Module({
  imports: [
    LocalThreadsRepositoryModule,
    SourcesModule,
    forwardRef(() => ModelsModule),
    forwardRef(() => KnowledgeBasesModule), // Threads ↔ KnowledgeBases (circular)
    MessagesModule,
    OrgsModule,
    StorageModule,
    // Both sit on the favorites↔{threads,workspaces} module cycle — see the
    // note in favorites.module.ts.
    forwardRef(() => WorkspacesModule),
    forwardRef(() => FavoritesModule),
    ThreadPiiMasksModule,
    McpModule,
    NotificationsModule,
    ReleaseNotesModule,
    forwardRef(() => RecordingsModule), // Threads → Recordings → Workspaces → Threads (circular)
  ],
  controllers: [
    ThreadsController,
    ThreadSourcesController,
    ThreadKnowledgeBasesController,
    ThreadMcpIntegrationsController,
    GeneratedImagesController,
    ThreadMessagesController,
  ],
  providers: [
    GetThreadSourceProgressUseCase,
    {
      provide: ThreadsRepository,
      useExisting: LocalThreadsRepository,
    },
    {
      provide: GeneratedImagesRepository,
      useExisting: LocalGeneratedImagesRepository,
    },
    {
      provide: ThreadCompactionsRepository,
      useExisting: LocalThreadCompactionsRepository,
    },
    // Use cases
    CreateThreadUseCase,
    FindThreadUseCase,
    FindThreadContextRefsUseCase,
    FindThreadCitationContextUseCase,
    FindAllThreadsUseCase,
    HasThreadsUseCase,
    FindThreadsByIdsUseCase,
    FindPastChatsUseCase,
    FindPastChatUseCase,
    GrepPastMessagesUseCase,
    DeleteThreadUseCase,
    DeleteExpiredThreadUseCase,
    AddMessageToThreadUseCase,
    AddSourceToThreadUseCase,
    AddFileSourceToThreadUseCase,
    CreateThreadSourceUploadUseCase,
    CompleteThreadSourceUploadUseCase,
    RemoveSourceFromThreadUseCase,
    GetThreadSourcesUseCase,
    ResolveThreadFileUseCase,
    UpdateThreadTitleUseCase,
    AddLoadedCapabilitiesToThreadUseCase,
    AttachEnvironmentToThreadUseCase,
    AssignThreadToWorkspaceUseCase,
    GenerateAndSetThreadTitleUseCase,
    ReplaceModelWithUserDefaultUseCase,
    FindAllThreadsByOrgWithSourcesUseCase,
    AddMcpIntegrationToThreadUseCase,
    RemoveMcpIntegrationFromThreadUseCase,
    AddKnowledgeBaseToThreadUseCase,
    RemoveKnowledgeBaseFromThreadUseCase,
    RemoveSkillSourcesFromThreadsUseCase,
    RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase,
    RemoveDirectKnowledgeBaseFromThreadsUseCase,
    SaveGeneratedImageUseCase,
    DownloadGeneratedImageUseCase,
    DownloadMessageImageUseCase,
    DownloadReferenceImagesUseCase,
    CleanupStaleThreadSourcesUseCase,
    RecordThreadActivityUseCase,
    FindExpiredThreadRefsByOrgUseCase,
    AppendThreadCompactionUseCase,
    InvalidateHistoryFromMessageUseCase,
    UpdateThreadContextTokensUseCase,
    // Listeners
    ThreadActivityListener,
    ThreadsUserDeletionRequestedListener,
    ThreadsWorkspaceDeletionRequestedListener,
    PermittedLanguageModelDeletingListener,
    // Services
    ThreadDeletionService,
    // Tasks
    StaleThreadSourcesCleanupTask,
    // Mappers
    SourceDtoMapper,
    GetThreadDtoMapper,
    GetThreadsDtoMapper,
    MessageDtoMapper,
    PiiMaskDtoMapper,
  ],
  exports: [
    // Export use cases
    CreateThreadUseCase,
    FindThreadUseCase,
    FindThreadContextRefsUseCase,
    FindThreadCitationContextUseCase,
    FindAllThreadsUseCase,
    HasThreadsUseCase,
    FindThreadsByIdsUseCase,
    FindPastChatsUseCase,
    FindPastChatUseCase,
    GrepPastMessagesUseCase,
    DeleteThreadUseCase,
    DeleteExpiredThreadUseCase,
    AddMessageToThreadUseCase,
    AddSourceToThreadUseCase,
    RemoveSourceFromThreadUseCase,
    GetThreadSourcesUseCase,
    ResolveThreadFileUseCase,
    UpdateThreadTitleUseCase,
    AddLoadedCapabilitiesToThreadUseCase,
    AttachEnvironmentToThreadUseCase,
    GenerateAndSetThreadTitleUseCase,
    FindAllThreadsByOrgWithSourcesUseCase,
    AddMcpIntegrationToThreadUseCase,
    RemoveMcpIntegrationFromThreadUseCase,
    AddKnowledgeBaseToThreadUseCase,
    RemoveKnowledgeBaseFromThreadUseCase,
    RemoveSkillSourcesFromThreadsUseCase,
    RemoveKnowledgeBaseAssignmentsByOriginSkillUseCase,
    RemoveDirectKnowledgeBaseFromThreadsUseCase,
    SaveGeneratedImageUseCase,
    DownloadReferenceImagesUseCase,
    FindExpiredThreadRefsByOrgUseCase,
    AppendThreadCompactionUseCase,
    UpdateThreadContextTokensUseCase,
  ],
})
export class ThreadsModule {}
