import { FindKnowledgeBaseForThreadUseCase } from './application/use-cases/find-knowledge-base-for-thread/find-knowledge-base-for-thread.use-case';
import { forwardRef, Module } from '@nestjs/common';
import { LocalKnowledgeBaseRepositoryModule } from './infrastructure/persistence/local/local-knowledge-base-repository.module';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { IndexersModule } from 'src/domain/rag/indexers/indexers.module';
import { ContextModule } from 'src/common/context/context.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { StorageModule } from 'src/domain/storage/storage.module';
import { FindAccessibleKnowledgeBaseUseCase } from './application/use-cases/find-accessible-knowledge-base/find-accessible-knowledge-base.use-case';
import { FindAccessibleKnowledgeBasesByIdsUseCase } from './application/use-cases/find-accessible-knowledge-bases-by-ids/find-accessible-knowledge-bases-by-ids.use-case';
import { GetAccessibleKnowledgeBaseContextsUseCase } from './application/use-cases/get-accessible-knowledge-base-contexts/get-accessible-knowledge-base-contexts.use-case';
import { KnowledgeBaseAccessService } from './application/services/knowledge-base-access.service';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { CountKnowledgeBaseDocumentsUseCase } from './application/use-cases/count-knowledge-base-documents/count-knowledge-base-documents.use-case';
import { KnowledgeBasesUserDeletionRequestedListener } from './application/listeners/user-deletion-requested.listener';
import { KnowledgeBasesWorkspaceDeletionRequestedListener } from './application/listeners/workspace-deletion-requested.listener';
import { KnowledgeBasesTeamDeletionRequestedListener } from 'src/domain/knowledge-bases/application/listeners/team-deletion-requested.listener';
import { KnowledgeBaseProcessingCleanupService } from 'src/domain/knowledge-bases/application/services/knowledge-base-processing-cleanup.service';
import { TeamsApplicationModule } from 'src/iam/teams/teams-application.module';
import { FindKnowledgeBasesByIdsUseCase } from 'src/domain/knowledge-bases/application/use-cases/find-knowledge-bases-by-ids/find-knowledge-bases-by-ids.use-case';
import { KnowledgeBaseOwnerChangeService } from 'src/domain/knowledge-bases/application/services/knowledge-base-owner-change.service';
import { ChangeKnowledgeBaseOwnerUseCase } from 'src/domain/knowledge-bases/application/use-cases/change-knowledge-base-owner/change-knowledge-base-owner.use-case';
import { PreviewKnowledgeBaseOwnerChangeUseCase } from 'src/domain/knowledge-bases/application/use-cases/preview-knowledge-base-owner-change/preview-knowledge-base-owner-change.use-case';
import { KnowledgeBaseOwnerController } from 'src/domain/knowledge-bases/presenters/http/knowledge-base-owner.controller';
import { SkillsModule } from 'src/domain/skills/skills.module';
import { ThreadsModule } from 'src/domain/threads/threads.module';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { UsersModule } from 'src/iam/users/users.module';
import { KnowledgeBaseMadeAvailableNotifier } from 'src/domain/knowledge-bases/application/services/knowledge-base-made-available-notifier.service';

// Use Cases
import { CreateKnowledgeBaseUseCase } from './application/use-cases/create-knowledge-base/create-knowledge-base.use-case';
import { UpdateKnowledgeBaseUseCase } from './application/use-cases/update-knowledge-base/update-knowledge-base.use-case';
import { DeleteKnowledgeBaseUseCase } from './application/use-cases/delete-knowledge-base/delete-knowledge-base.use-case';
import { FindKnowledgeBaseUseCase } from './application/use-cases/find-knowledge-base/find-knowledge-base.use-case';
import { ListKnowledgeBasesUseCase } from './application/use-cases/list-knowledge-bases/list-knowledge-bases.use-case';
import { AddDocumentToKnowledgeBaseUseCase } from './application/use-cases/add-document-to-knowledge-base/add-document-to-knowledge-base.use-case';
import { CreateKnowledgeBaseUploadUseCase } from './application/use-cases/create-knowledge-base-upload/create-knowledge-base-upload.use-case';
import { CompleteKnowledgeBaseUploadUseCase } from './application/use-cases/complete-knowledge-base-upload/complete-knowledge-base-upload.use-case';
import { RemoveDocumentFromKnowledgeBaseUseCase } from './application/use-cases/remove-document-from-knowledge-base/remove-document-from-knowledge-base.use-case';
import { RemoveFailedDocumentsFromKnowledgeBaseUseCase } from './application/use-cases/remove-failed-documents-from-knowledge-base/remove-failed-documents-from-knowledge-base.use-case';
import { AddSyncedDocumentsToKnowledgeBaseUseCase } from './application/use-cases/add-synced-documents-to-knowledge-base/add-synced-documents-to-knowledge-base.use-case';
import { AssertKnowledgeBaseWriteAccessUseCase } from './application/use-cases/assert-knowledge-base-write-access/assert-knowledge-base-write-access.use-case';
import { AssertKnowledgeBaseReadAccessUseCase } from './application/use-cases/assert-knowledge-base-read-access/assert-knowledge-base-read-access.use-case';
import { LockKnowledgeBaseUseCase } from './application/use-cases/lock-knowledge-base/lock-knowledge-base.use-case';
import { ListKnowledgeBaseDocumentsUseCase } from './application/use-cases/list-knowledge-base-documents/list-knowledge-base-documents.use-case';
import { QueryKnowledgeBaseUseCase } from './application/use-cases/query-knowledge-base/query-knowledge-base.use-case';
import { GetKnowledgeBaseDocumentTextUseCase } from './application/use-cases/get-knowledge-base-document-text/get-knowledge-base-document-text.use-case';
import { SetKnowledgeBaseActivationUseCase } from './application/use-cases/set-knowledge-base-activation/set-knowledge-base-activation.use-case';
import { FindActiveKnowledgeBasesUseCase } from './application/use-cases/find-active-knowledge-bases/find-active-knowledge-bases.use-case';

// Presenters
import { KnowledgeBasesController } from './presenters/http/knowledge-bases.controller';
import { KnowledgeBaseUploadsController } from './presenters/http/knowledge-base-uploads.controller';
import { KnowledgeBaseDtoMapper } from './presenters/http/mappers/knowledge-base-dto.mapper';

@Module({
  imports: [
    LocalKnowledgeBaseRepositoryModule,
    SourcesModule,
    IndexersModule,
    ContextModule,
    PermissionsModule,
    TeamsApplicationModule,
    StorageModule,
    NotificationsModule,
    UsersModule,
    forwardRef(() => SkillsModule),
    forwardRef(() => ThreadsModule),
    forwardRef(() => WorkspacesModule),
  ],
  providers: [
    FindKnowledgeBaseForThreadUseCase,
    FindAccessibleKnowledgeBaseUseCase,
    FindAccessibleKnowledgeBasesByIdsUseCase,
    GetAccessibleKnowledgeBaseContextsUseCase,
    CountKnowledgeBaseDocumentsUseCase,
    KnowledgeBaseAccessService,
    FindKnowledgeBasesByIdsUseCase,
    KnowledgeBaseOwnerChangeService,
    KnowledgeBaseMadeAvailableNotifier,
    ChangeKnowledgeBaseOwnerUseCase,
    PreviewKnowledgeBaseOwnerChangeUseCase,
    // Use Cases
    CreateKnowledgeBaseUseCase,
    UpdateKnowledgeBaseUseCase,
    DeleteKnowledgeBaseUseCase,
    FindKnowledgeBaseUseCase,
    ListKnowledgeBasesUseCase,
    AddDocumentToKnowledgeBaseUseCase,
    CreateKnowledgeBaseUploadUseCase,
    CompleteKnowledgeBaseUploadUseCase,
    RemoveDocumentFromKnowledgeBaseUseCase,
    RemoveFailedDocumentsFromKnowledgeBaseUseCase,
    AddSyncedDocumentsToKnowledgeBaseUseCase,
    AssertKnowledgeBaseWriteAccessUseCase,
    AssertKnowledgeBaseReadAccessUseCase,
    LockKnowledgeBaseUseCase,
    ListKnowledgeBaseDocumentsUseCase,
    QueryKnowledgeBaseUseCase,
    GetKnowledgeBaseDocumentTextUseCase,
    SetKnowledgeBaseActivationUseCase,
    FindActiveKnowledgeBasesUseCase,
    // Presenters
    KnowledgeBaseDtoMapper,
    KnowledgeBaseProcessingCleanupService,
    // Listeners
    KnowledgeBasesUserDeletionRequestedListener,
    KnowledgeBasesWorkspaceDeletionRequestedListener,
    KnowledgeBasesTeamDeletionRequestedListener,
  ],
  controllers: [
    KnowledgeBasesController,
    KnowledgeBaseUploadsController,
    KnowledgeBaseOwnerController,
  ],
  exports: [
    FindKnowledgeBasesByIdsUseCase,
    FindKnowledgeBaseForThreadUseCase,
    FindAccessibleKnowledgeBaseUseCase,
    FindAccessibleKnowledgeBasesByIdsUseCase,
    GetAccessibleKnowledgeBaseContextsUseCase,
    CountKnowledgeBaseDocumentsUseCase,
    CreateKnowledgeBaseUseCase,
    UpdateKnowledgeBaseUseCase,
    DeleteKnowledgeBaseUseCase,
    FindKnowledgeBaseUseCase,
    ListKnowledgeBasesUseCase,
    AddDocumentToKnowledgeBaseUseCase,
    RemoveDocumentFromKnowledgeBaseUseCase,
    RemoveFailedDocumentsFromKnowledgeBaseUseCase,
    AddSyncedDocumentsToKnowledgeBaseUseCase,
    AssertKnowledgeBaseWriteAccessUseCase,
    AssertKnowledgeBaseReadAccessUseCase,
    LockKnowledgeBaseUseCase,
    ListKnowledgeBaseDocumentsUseCase,
    QueryKnowledgeBaseUseCase,
    GetKnowledgeBaseDocumentTextUseCase,
    FindActiveKnowledgeBasesUseCase,
  ],
})
export class KnowledgeBasesModule {}
