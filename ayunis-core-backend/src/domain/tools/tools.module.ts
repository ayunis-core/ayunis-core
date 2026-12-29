import { forwardRef, Module } from '@nestjs/common';
import { ToolHandlerRegistry } from 'src/domain/tools/application/services/tool-handler.registry';
import {
  TOOL_HANDLER_ENTRIES_PROVIDER,
  TOOL_HANDLER_PROVIDERS,
} from 'src/domain/tools/application/services/tool-handler-entries.provider';
import { ToolConfigRepository } from 'src/domain/tools/application/ports/tool-config.repository.port';
import { LocalToolConfigRepository } from './infrastructure/persistence/local/local-tool-config.repository';
import { ToolFactory } from 'src/domain/tools/application/services/tool.factory';
import { SourcesModule } from 'src/domain/sources/sources.module';
import { LocalToolConfigRepositoryModule } from './infrastructure/persistence/local/local-tool-config-repository.module';
import { RetrieverModule } from 'src/domain/retrievers/retriever.module';
import { ToolConfigMapper } from './infrastructure/persistence/local/mappers/tool-config.mapper';
import { AssembleToolUseCase } from './application/use-cases/assemble-tool/assemble-tool.use-case';
import { ExecuteToolUseCase } from './application/use-cases/execute-tool/execute-tool.use-case';
import { ThreadsModule } from 'src/domain/threads/threads.module';
import { McpModule } from 'src/domain/mcp/mcp.module';
import { SkillsModule } from 'src/domain/skills/skills.module';
import { KnowledgeBasesModule } from 'src/domain/knowledge-bases/knowledge-bases.module';
import { RecordingsModule } from 'src/domain/recordings/recordings.module';
import { OparlModule } from 'src/domain/oparl/oparl.module';
import { SkillTemplatesModule } from 'src/domain/skill-templates/skill-templates.module';
import { ArtifactsModule } from 'src/domain/artifacts/artifacts.module';
import { ModelsModule } from 'src/domain/models/models.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { MarketplaceModule } from 'src/domain/marketplace/marketplace.module';
import { PermissionsModule } from 'src/iam/permissions/permissions.module';
import { AuthorizedCsvSourceResolverService } from 'src/domain/tools/application/services/authorized-csv-source-resolver.service';
import { JsxDatasetBindingsService } from 'src/domain/tools/application/services/jsx-dataset-bindings.service';
import { DeckImageBindingsService } from 'src/domain/tools/application/services/deck-image-bindings.service';
import { McpFileHandoverService } from 'src/domain/tools/application/services/mcp-file-handover.service';
import { NotificationsModule } from 'src/domain/notifications/notifications.module';
import { MemoryModule } from 'src/domain/memory/memory.module';
import { ChatSettingsModule } from 'src/domain/chat-settings/chat-settings.module';
import { ThreadPiiMasksModule } from 'src/domain/thread-pii-masks/thread-pii-masks.module';
import { AnonymizationSettingsModule } from 'src/domain/anonymization-settings/anonymization-settings.module';
import { EnvironmentsModule } from 'src/domain/environments/environments.module';

@Module({
  imports: [
    SourcesModule,
    forwardRef(() => ThreadsModule),
    forwardRef(() => ModelsModule),
    LocalToolConfigRepositoryModule,
    RetrieverModule,
    McpModule,
    SkillsModule,
    KnowledgeBasesModule,
    RecordingsModule,
    OparlModule,
    SkillTemplatesModule,
    ArtifactsModule,
    QuotasModule,
    MarketplaceModule,
    PermissionsModule,
    NotificationsModule,
    MemoryModule,
    ChatSettingsModule,
    ThreadPiiMasksModule,
    AnonymizationSettingsModule,
    EnvironmentsModule,
  ],
  providers: [
    // Use cases
    AssembleToolUseCase,
    ExecuteToolUseCase,
    // Core services and registries
    ToolHandlerRegistry,
    AuthorizedCsvSourceResolverService,
    JsxDatasetBindingsService,
    DeckImageBindingsService,
    McpFileHandoverService,
    ...TOOL_HANDLER_PROVIDERS,
    TOOL_HANDLER_ENTRIES_PROVIDER,
    // Repositories and factories
    {
      provide: ToolConfigRepository,
      useExisting: LocalToolConfigRepository,
    },
    {
      provide: ToolFactory,
      useClass: ToolFactory,
    },

    // Mappers
    ToolConfigMapper,
  ],
  exports: [
    // Export use cases
    AssembleToolUseCase,
    ExecuteToolUseCase,
  ],
  controllers: [],
})
export class ToolsModule {}
