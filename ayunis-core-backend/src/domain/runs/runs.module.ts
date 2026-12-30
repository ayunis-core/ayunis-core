import { forwardRef, Module } from '@nestjs/common';
import { FeatureFlagsModule } from 'src/iam/feature-flags/feature-flags.module';
import { OrgsModule } from 'src/iam/orgs/orgs.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { ModelsModule } from 'src/domain/models/models.module';
import { ToolsModule } from 'src/domain/tools/tools.module';
import { MessagesModule } from 'src/domain/messages/messages.module';
import { ThreadsModule } from 'src/domain/threads/threads.module';
import { RunsController } from './presenters/http/runs.controller';
import { ThreadAiContextController } from './presenters/http/thread-ai-context.controller';
import { ActiveRunsController } from './presenters/http/active-runs.controller';
import { ActiveThreadRuns } from './application/services/active-thread-runs.service';
import { FindActiveThreadRunsUseCase } from './application/use-cases/find-active-thread-runs/find-active-thread-runs.use-case';
import { AttachToThreadRunUseCase } from './application/use-cases/attach-to-thread-run/attach-to-thread-run.use-case';
import { CancelThreadRunUseCase } from './application/use-cases/cancel-thread-run/cancel-thread-run.use-case';
import { CancelRunsOnThreadDeletionListener } from './application/listeners/cancel-runs-on-thread-deletion.listener';
import { ExecuteRunUseCase } from './application/use-cases/execute-run/execute-run.use-case';
import { ExecuteRunAndSetTitleUseCase } from './application/use-cases/execute-run-and-set-title/execute-run-and-set-title.use-case';
import { SendMessageUseCase } from './application/use-cases/send-message/send-message.use-case';
import { GetThreadAiContextUseCase } from './application/use-cases/get-thread-ai-context/get-thread-ai-context.use-case';
import { RunEventResponseMapper } from './presenters/http/mappers/run-event-response.mapper';
import { MessageDtoMapper } from 'src/domain/threads/presenters/http/mappers/message.mapper';
import { ThreadAiContextResponseMapper } from './presenters/http/mappers/thread-ai-context-response.mapper';
import { SourceCitationResponseMapper } from './presenters/http/mappers/source-citation-response.mapper';
import { RunSsePresenter } from './presenters/http/sse/run-sse.presenter';
import { SendMessageRequestValidator } from './presenters/http/validation/send-message-request.validator';
import { BackendToolAdapter } from 'src/domain/runs/application/services/agent-runtime/backend-tool.adapter';
import { PersistenceHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/persistence-hook.factory';
import { UsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/usage-hook.factory';
import { ContextSizeHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-size-hook.factory';
import { ContextCompactionHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-compaction-hook.factory';
import { ConversationSummarizer } from 'src/domain/runs/application/services/conversation-summarizer.service';
import { ThreadCompactionRecorder } from 'src/domain/runs/application/services/thread-compaction-recorder.service';
import { CreditGateHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/credit-gate-hook.factory';
import { ToolUsageHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/tool-usage-hook.factory';
import { ContextBudgetHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/context-budget-hook.factory';
import { ModelCallObservabilityHookFactory } from 'src/domain/runs/application/services/agent-runtime/hooks/model-call-observability-hook.factory';
import { RuntimeHistoryMaterializer } from 'src/domain/runs/application/services/agent-runtime/runtime-history-materializer.service';
import { RunAssemblyService } from './application/services/run-assembly.service';
import { ArtifactToolAssemblerService } from './application/services/artifact-tool-assembler.service';
import { McpToolAssemblerService } from './application/services/mcp-tool-assembler.service';
import { ToolResultCollectorService } from './application/services/tool-result-collector.service';
import { ToolResultImagesService } from './application/services/tool-result-images.service';
import { ToolCallConfirmationService } from './application/services/tool-call-confirmation.service';
import { AnswerRegenerationService } from './application/services/answer-regeneration.service';
import { MessageCleanupService } from './application/services/message-cleanup.service';
import { ThreadRunLock } from './application/services/thread-run-lock.service';
import { RunTelemetryService } from './application/services/run-telemetry.service';
import { EffectiveRunModelResolverService } from './application/services/effective-run-model-resolver.service';
import { PersonalContextAccessService } from 'src/domain/runs/application/services/personal-context-access.service';
import { RunModelAdmissionService } from 'src/domain/runs/application/services/run-model-admission.service';
import { UnmaskedTermsService } from './application/services/unmasked-terms.service';
import { AnonymizationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/anonymization.capability';
import { ArtifactsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/artifacts.capability';
import { InteractiveArtifactsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/interactive-artifacts.capability';
import { SlideDecksCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/slide-decks.capability';
import { ReplyLanguageCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/reply-language.capability';
import { BehaviorCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/behavior.capability';
import { PlainFormattingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/plain-formatting.capability';
import { VisualAnswersCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/visual-answers.capability';
import { CodeExecutionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/code-execution.capability';
import { CustomInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/custom-instructions.capability';
import { DataHandlingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/data-handling.capability';
import { DateTimeCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/date-time.capability';
import { EmailCalendarCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/email-calendar.capability';
import { FilesChartsMapCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/files-charts-map.capability';
import { ImageGenerationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/image-generation.capability';
import { InternetCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/internet.capability';
import { KnowledgeBasesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/knowledge-bases.capability';
import { RecordingsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/recordings.capability';
import { OparlCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/oparl.capability';
import { LegalReferencesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/legal-references.capability';
import { McpCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/mcp.capability';
import { McpActivationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/mcp-activation.capability';
import { RemoteEnvironmentCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/remote-environment.capability';
import { EnvironmentsModule } from 'src/domain/environments/environments.module';
import { SkillUseCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/skill-use.capability';
import { ToolLoaderCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/tool-loader.capability';
import { SkillManagementCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/skill-management.capability';
import { RoutinesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/routines.capability';
import { AnonymizationExceptionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/anonymization-exception.capability';
import { ThreadSourcesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/thread-sources.capability';
import { WorkspaceInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/workspace-instructions.capability';
import { RunCapabilityContextFactory } from 'src/domain/runs/application/services/run-capabilities/run-capability-context.factory';
import { FinishRoutineCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/finish-routine.capability';
import { NotificationsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/notifications.capability';
import { NotificationContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/notification-context.capability';
import { ReleaseNoteContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/release-note-context.capability';
import { RecordingContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/recording-context.capability';
import { OnboardingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/onboarding.capability';
import { AskUserCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/ask-user.capability';
import { FeatureGuideCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/feature-guide.capability';
import { OutlookAddInCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/outlook-add-in.capability';
import { ExcelAddInCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/excel-add-in.capability';
import { ReleaseNotesModule } from 'src/domain/release-notes/release-notes.module';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { RoutineContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/routine-context.capability';
import { MemoryCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/memory.capability';
import { ChatHistoryCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/chat-history.capability';
import { AdoptionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/adoption.capability';
import { MemoryModule } from 'src/domain/memory/memory.module';
import { RoutineInternetCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/routine-internet.capability';
import { ChatRunProfile } from 'src/domain/runs/application/services/run-profiles/chat-run-profile.service';
import { commonOfficeRunCapabilitiesProvider } from 'src/domain/runs/application/services/run-profiles/common-office-run-capabilities.provider';
import { OfficeRunProfileFactory } from 'src/domain/runs/application/services/run-profiles/office-run-profile.factory';
import { officeRunProfilesProvider } from 'src/domain/runs/application/services/run-profiles/office-run-profiles.provider';
import { RoutineRunProfile } from 'src/domain/runs/application/services/run-profiles/routine-run-profile.service';
import { ExecuteUnattendedRunUseCase } from './application/use-cases/execute-unattended-run/execute-unattended-run.use-case';
import { RunProfileAssembler } from 'src/domain/runs/application/services/run-profiles/run-profile-assembler.service';
import { RunProfileRegistry } from 'src/domain/runs/application/services/run-profiles/run-profile.registry';

import { McpModule } from 'src/domain/mcp/mcp.module';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { AnonymizationSettingsModule } from 'src/domain/anonymization-settings/anonymization-settings.module';
import { ThreadPiiMasksModule } from 'src/domain/thread-pii-masks/thread-pii-masks.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { SkillsModule } from 'src/domain/skills/skills.module';
import { SkillTemplatesModule } from 'src/domain/skill-templates/skill-templates.module';
import { ChatSettingsModule } from 'src/domain/chat-settings/chat-settings.module';
import { ArtifactsModule } from 'src/domain/artifacts/artifacts.module';
import { LetterheadsModule } from 'src/domain/letterheads/letterheads.module';
import { WorkspacesModule } from 'src/domain/workspaces/workspaces.module';
import { KnowledgeBasesModule } from 'src/domain/knowledge-bases/knowledge-bases.module';
import { RecordingsModule } from 'src/domain/recordings/recordings.module';
import { OparlModule } from 'src/domain/oparl/oparl.module';
import { RoutinesModule } from 'src/domain/routines/routines.module';
import { GetThreadSourceCitationUseCase } from './application/use-cases/get-thread-source-citation/get-thread-source-citation.use-case';
import { ThreadSourceCitationsController } from './presenters/http/thread-source-citations.controller';

@Module({
  imports: [
    ModelsModule,
    ThreadsModule,
    MessagesModule,
    ToolsModule,
    McpModule,
    SourcesModule,
    AnonymizationSettingsModule,
    ThreadPiiMasksModule,
    QuotasModule,
    SkillsModule,
    SkillTemplatesModule,
    ChatSettingsModule,
    ArtifactsModule,
    LetterheadsModule,
    WorkspacesModule,
    KnowledgeBasesModule,
    RecordingsModule,
    OparlModule,
    NotificationsModule,
    ReleaseNotesModule,
    MemoryModule,
    forwardRef(() => RoutinesModule), // Runs → Routines → Runs (circular)
    PermissionsModule,
    OrgsModule,
    FeatureFlagsModule,
    EnvironmentsModule,
  ],
  controllers: [
    RunsController,
    ActiveRunsController,
    ThreadAiContextController,
    ThreadSourceCitationsController,
  ],
  providers: [
    ExecuteRunUseCase,
    GetThreadAiContextUseCase,
    GetThreadSourceCitationUseCase,
    BackendToolAdapter,
    PersistenceHookFactory,
    CreditGateHookFactory,
    UsageHookFactory,
    ContextSizeHookFactory,
    ContextCompactionHookFactory,
    ConversationSummarizer,
    ThreadCompactionRecorder,
    ToolUsageHookFactory,
    ContextBudgetHookFactory,
    RuntimeHistoryMaterializer,
    RunAssemblyService,
    ModelCallObservabilityHookFactory,
    ExecuteRunAndSetTitleUseCase,
    SendMessageUseCase,
    RunEventResponseMapper,
    MessageDtoMapper,
    ThreadAiContextResponseMapper,
    SourceCitationResponseMapper,
    RunSsePresenter,
    SendMessageRequestValidator,
    ArtifactToolAssemblerService,
    McpToolAssemblerService,
    ToolResultCollectorService,
    ToolResultImagesService,
    ToolCallConfirmationService,
    AnswerRegenerationService,
    MessageCleanupService,
    ThreadRunLock,
    ActiveThreadRuns,
    FindActiveThreadRunsUseCase,
    AttachToThreadRunUseCase,
    CancelThreadRunUseCase,
    CancelRunsOnThreadDeletionListener,
    RunTelemetryService,
    EffectiveRunModelResolverService,
    PersonalContextAccessService,
    RunModelAdmissionService,
    UnmaskedTermsService,
    RunProfileRegistry,
    commonOfficeRunCapabilitiesProvider,
    OfficeRunProfileFactory,
    officeRunProfilesProvider,
    RunProfileAssembler,
    RunCapabilityContextFactory,
    ChatRunProfile,
    RoutineRunProfile,
    AnonymizationCapability,
    ArtifactsCapability,
    InteractiveArtifactsCapability,
    SlideDecksCapability,
    BehaviorCapability,
    PlainFormattingCapability,
    VisualAnswersCapability,
    ReplyLanguageCapability,
    OutlookAddInCapability,
    ExcelAddInCapability,
    CodeExecutionCapability,
    CustomInstructionsCapability,
    DataHandlingCapability,
    DateTimeCapability,
    EmailCalendarCapability,
    FilesChartsMapCapability,
    ImageGenerationCapability,
    InternetCapability,
    KnowledgeBasesCapability,
    RecordingsCapability,
    OparlCapability,
    LegalReferencesCapability,
    McpCapability,
    McpActivationCapability,
    RemoteEnvironmentCapability,
    SkillUseCapability,
    ToolLoaderCapability,
    SkillManagementCapability,
    RoutinesCapability,
    AnonymizationExceptionCapability,
    ThreadSourcesCapability,
    WorkspaceInstructionsCapability,
    NotificationContextCapability,
    ReleaseNoteContextCapability,
    RecordingContextCapability,
    AskUserCapability,
    OnboardingCapability,
    FeatureGuideCapability,
    MemoryCapability,
    ChatHistoryCapability,
    AdoptionCapability,
    RoutineContextCapability,
    RoutineInternetCapability,
    NotificationsCapability,
    FinishRoutineCapability,
    ExecuteUnattendedRunUseCase,
  ],
  exports: [
    ExecuteRunUseCase,
    ExecuteRunAndSetTitleUseCase,
    ExecuteUnattendedRunUseCase,
  ],
})
export class RunsModule {}
