import type { Provider, Type } from '@nestjs/common';
import {
  TOOL_HANDLER_ENTRIES,
  type ToolConstructor,
  type ToolHandlerEntry,
} from './tool-handler.registry';
import type { ToolExecutionHandler } from 'src/domain/tools/application/ports/execution.handler.port';
import { HttpToolHandler } from 'src/domain/tools/application/services/handlers/http-tool.handler';
import { SourceQueryToolHandler } from 'src/domain/tools/application/services/handlers/source-query-tool.handler';
import { SourceGetTextToolHandler } from 'src/domain/tools/application/services/handlers/source-get-text-tool.handler';
import { InternetSearchToolHandler } from 'src/domain/tools/application/services/handlers/internet-search-tool.handler';
import { WebsiteContentToolHandler } from 'src/domain/tools/application/services/handlers/website-content-tool.handler';
import { CodeExecutionToolHandler } from 'src/domain/tools/application/services/handlers/code-execution-tool.handler';
import { McpIntegrationToolHandler } from 'src/domain/tools/application/services/handlers/mcp-integration-tool.handler';
import { McpIntegrationResourceHandler } from 'src/domain/tools/application/services/handlers/mcp-integration-resource.handler';
import { ActivateSkillToolHandler } from 'src/domain/tools/application/services/handlers/activate-skill-tool.handler';
import { LoadToolsToolHandler } from 'src/domain/tools/application/services/handlers/load-tools-tool.handler';
import { ActivateMcpToolHandler } from 'src/domain/tools/application/services/handlers/activate-mcp-tool.handler';
import { RequestEnvironmentToolHandler } from 'src/domain/tools/application/services/handlers/request-environment-tool.handler';
import { RemoteEnvironmentToolHandler } from 'src/domain/tools/application/services/handlers/remote-environment-tool.handler';
import { KnowledgeQueryToolHandler } from 'src/domain/tools/application/services/handlers/knowledge-query-tool.handler';
import { KnowledgeGetTextToolHandler } from 'src/domain/tools/application/services/handlers/knowledge-get-text-tool.handler';
import { RecordingSearchToolHandler } from 'src/domain/tools/application/services/handlers/recording-search-tool.handler';
import { RecordingListToolHandler } from 'src/domain/tools/application/services/handlers/recording-list-tool.handler';
import { RecordingListTurnsToolHandler } from 'src/domain/tools/application/services/handlers/recording-list-turns-tool.handler';
import { OparlSearchToolHandler } from 'src/domain/tools/application/services/handlers/oparl-search-tool.handler';
import { OparlGetToolHandler } from 'src/domain/tools/application/services/handlers/oparl-get-tool.handler';
import { OparlReadFileToolHandler } from 'src/domain/tools/application/services/handlers/oparl-read-file-tool.handler';
import { OparlListToolHandler } from 'src/domain/tools/application/services/handlers/oparl-list-tool.handler';
import { CreateDocumentToolHandler } from 'src/domain/tools/application/services/handlers/create-document-tool.handler';
import { UpdateDocumentToolHandler } from 'src/domain/tools/application/services/handlers/update-document-tool.handler';
import { EditDocumentToolHandler } from 'src/domain/tools/application/services/handlers/edit-document-tool.handler';
import { ReadDocumentToolHandler } from 'src/domain/tools/application/services/handlers/read-document-tool.handler';
import { GenerateImageToolHandler } from 'src/domain/tools/application/services/handlers/generate-image-tool.handler';
import { CreateDiagramToolHandler } from 'src/domain/tools/application/services/handlers/create-diagram-tool.handler';
import { UpdateDiagramToolHandler } from 'src/domain/tools/application/services/handlers/update-diagram-tool.handler';
import { CreateSpreadsheetToolHandler } from 'src/domain/tools/application/services/handlers/create-spreadsheet-tool.handler';
import { UpdateSpreadsheetToolHandler } from 'src/domain/tools/application/services/handlers/update-spreadsheet-tool.handler';
import { CreateJsxToolHandler } from 'src/domain/tools/application/services/handlers/create-jsx-tool.handler';
import { UpdateJsxToolHandler } from 'src/domain/tools/application/services/handlers/update-jsx-tool.handler';
import { EditJsxToolHandler } from 'src/domain/tools/application/services/handlers/edit-jsx-tool.handler';
import { ReadJsxToolHandler } from 'src/domain/tools/application/services/handlers/read-jsx-tool.handler';
import { CreateDeckToolHandler } from 'src/domain/tools/application/services/handlers/create-deck-tool.handler';
import { EditDeckToolHandler } from 'src/domain/tools/application/services/handlers/edit-deck-tool.handler';
import { ReadDeckToolHandler } from 'src/domain/tools/application/services/handlers/read-deck-tool.handler';
import { InspectDataToolHandler } from 'src/domain/tools/application/services/handlers/inspect-data-tool.handler';
import { MarketplaceSearchToolHandler } from 'src/domain/tools/application/services/handlers/marketplace-search-tool.handler';
import { SendNotificationToolHandler } from 'src/domain/tools/application/services/handlers/send-notification-tool.handler';
import { AddAnonymizationExceptionToolHandler } from 'src/domain/tools/application/services/handlers/add-anonymization-exception-tool.handler';
import { GetMemoryToolHandler } from 'src/domain/tools/application/services/handlers/get-memory-tool.handler';
import { SetMemoryToolHandler } from 'src/domain/tools/application/services/handlers/set-memory-tool.handler';
import { SetUserInstructionsToolHandler } from 'src/domain/tools/application/services/handlers/set-user-instructions-tool.handler';
import { ChatListToolHandler } from 'src/domain/tools/application/services/handlers/chat-list-tool.handler';
import { ChatReadToolHandler } from 'src/domain/tools/application/services/handlers/chat-read-tool.handler';
import { ChatGrepToolHandler } from 'src/domain/tools/application/services/handlers/chat-grep-tool.handler';
import { HttpTool } from 'src/domain/tools/domain/tools/http-tool.entity';
import { SourceQueryTool } from 'src/domain/tools/domain/tools/source-query-tool.entity';
import { SourceGetTextTool } from 'src/domain/tools/domain/tools/source-get-text-tool.entity';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { WebsiteContentTool } from 'src/domain/tools/domain/tools/website-content-tool.entity';
import { CodeExecutionTool } from 'src/domain/tools/domain/tools/code-execution-tool.entity';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { McpIntegrationResource } from 'src/domain/tools/domain/tools/mcp-integration-resource.entity';
import { ActivateSkillTool } from 'src/domain/tools/domain/tools/activate-skill-tool.entity';
import { LoadToolsTool } from 'src/domain/tools/domain/tools/load-tools-tool.entity';
import { ActivateMcpTool } from 'src/domain/tools/domain/tools/activate-mcp-tool.entity';
import { RequestEnvironmentTool } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { RemoteEnvironmentTool } from 'src/domain/tools/domain/tools/remote-environment-tool.entity';
import { KnowledgeQueryTool } from 'src/domain/tools/domain/tools/knowledge-query-tool.entity';
import { KnowledgeGetTextTool } from 'src/domain/tools/domain/tools/knowledge-get-text-tool.entity';
import { RecordingSearchTool } from 'src/domain/tools/domain/tools/recording-search-tool.entity';
import { RecordingListTool } from 'src/domain/tools/domain/tools/recording-list-tool.entity';
import { RecordingListTurnsTool } from 'src/domain/tools/domain/tools/recording-list-turns-tool.entity';
import { OparlSearchTool } from 'src/domain/tools/domain/tools/oparl-search-tool.entity';
import { OparlGetTool } from 'src/domain/tools/domain/tools/oparl-get-tool.entity';
import { OparlReadFileTool } from 'src/domain/tools/domain/tools/oparl-read-file-tool.entity';
import { OparlListTool } from 'src/domain/tools/domain/tools/oparl-list-tool.entity';
import { CreateDocumentTool } from 'src/domain/tools/domain/tools/create-document-tool.entity';
import { UpdateDocumentTool } from 'src/domain/tools/domain/tools/update-document-tool.entity';
import { EditDocumentTool } from 'src/domain/tools/domain/tools/edit-document-tool.entity';
import { ReadDocumentTool } from 'src/domain/tools/domain/tools/read-document-tool.entity';
import { GenerateImageTool } from 'src/domain/tools/domain/tools/generate-image-tool.entity';
import { CreateDiagramTool } from 'src/domain/tools/domain/tools/create-diagram-tool.entity';
import { UpdateDiagramTool } from 'src/domain/tools/domain/tools/update-diagram-tool.entity';
import { CreateSpreadsheetTool } from 'src/domain/tools/domain/tools/create-spreadsheet-tool.entity';
import { UpdateSpreadsheetTool } from 'src/domain/tools/domain/tools/update-spreadsheet-tool.entity';
import { CreateJsxTool } from 'src/domain/tools/domain/tools/create-jsx-tool.entity';
import { UpdateJsxTool } from 'src/domain/tools/domain/tools/update-jsx-tool.entity';
import { EditJsxTool } from 'src/domain/tools/domain/tools/edit-jsx-tool.entity';
import { ReadJsxTool } from 'src/domain/tools/domain/tools/read-jsx-tool.entity';
import { CreateDeckTool } from 'src/domain/tools/domain/tools/create-deck-tool.entity';
import { EditDeckTool } from 'src/domain/tools/domain/tools/edit-deck-tool.entity';
import { ReadDeckTool } from 'src/domain/tools/domain/tools/read-deck-tool.entity';
import { InspectDataTool } from 'src/domain/tools/domain/tools/inspect-data-tool.entity';
import { MarketplaceSearchTool } from 'src/domain/tools/domain/tools/marketplace-search-tool.entity';
import { SendNotificationTool } from 'src/domain/tools/domain/tools/send-notification-tool.entity';
import { AddAnonymizationExceptionTool } from 'src/domain/tools/domain/tools/add-anonymization-exception-tool.entity';
import { GetMemoryTool } from 'src/domain/tools/domain/tools/get-memory-tool.entity';
import { SetMemoryTool } from 'src/domain/tools/domain/tools/set-memory-tool.entity';
import { SetUserInstructionsTool } from 'src/domain/tools/domain/tools/set-user-instructions-tool.entity';
import { ChatListTool } from 'src/domain/tools/domain/tools/chat-list-tool.entity';
import { ChatReadTool } from 'src/domain/tools/domain/tools/chat-read-tool.entity';
import { ChatGrepTool } from 'src/domain/tools/domain/tools/chat-grep-tool.entity';

// The registry matches with instanceof and takes the first hit, so a subclass
// must be listed before its parent class.
const TOOL_HANDLER_PAIRS: readonly (readonly [
  ToolConstructor,
  Type<ToolExecutionHandler>,
])[] = [
  [HttpTool, HttpToolHandler],
  [SourceQueryTool, SourceQueryToolHandler],
  [SourceGetTextTool, SourceGetTextToolHandler],
  [InternetSearchTool, InternetSearchToolHandler],
  [WebsiteContentTool, WebsiteContentToolHandler],
  [CodeExecutionTool, CodeExecutionToolHandler],
  [McpIntegrationTool, McpIntegrationToolHandler],
  [McpIntegrationResource, McpIntegrationResourceHandler],
  [ActivateSkillTool, ActivateSkillToolHandler],
  [LoadToolsTool, LoadToolsToolHandler],
  [ActivateMcpTool, ActivateMcpToolHandler],
  [RequestEnvironmentTool, RequestEnvironmentToolHandler],
  [RemoteEnvironmentTool, RemoteEnvironmentToolHandler],
  [KnowledgeQueryTool, KnowledgeQueryToolHandler],
  [KnowledgeGetTextTool, KnowledgeGetTextToolHandler],
  [RecordingSearchTool, RecordingSearchToolHandler],
  [RecordingListTool, RecordingListToolHandler],
  [RecordingListTurnsTool, RecordingListTurnsToolHandler],
  [OparlSearchTool, OparlSearchToolHandler],
  [OparlGetTool, OparlGetToolHandler],
  [OparlReadFileTool, OparlReadFileToolHandler],
  [OparlListTool, OparlListToolHandler],
  [CreateDocumentTool, CreateDocumentToolHandler],
  [UpdateDocumentTool, UpdateDocumentToolHandler],
  [EditDocumentTool, EditDocumentToolHandler],
  [ReadDocumentTool, ReadDocumentToolHandler],
  [GenerateImageTool, GenerateImageToolHandler],
  [CreateDiagramTool, CreateDiagramToolHandler],
  [UpdateDiagramTool, UpdateDiagramToolHandler],
  [CreateSpreadsheetTool, CreateSpreadsheetToolHandler],
  [UpdateSpreadsheetTool, UpdateSpreadsheetToolHandler],
  [CreateJsxTool, CreateJsxToolHandler],
  [UpdateJsxTool, UpdateJsxToolHandler],
  [EditJsxTool, EditJsxToolHandler],
  [ReadJsxTool, ReadJsxToolHandler],
  [CreateDeckTool, CreateDeckToolHandler],
  [EditDeckTool, EditDeckToolHandler],
  [ReadDeckTool, ReadDeckToolHandler],
  [InspectDataTool, InspectDataToolHandler],
  [MarketplaceSearchTool, MarketplaceSearchToolHandler],
  [SendNotificationTool, SendNotificationToolHandler],
  [AddAnonymizationExceptionTool, AddAnonymizationExceptionToolHandler],
  [GetMemoryTool, GetMemoryToolHandler],
  [SetMemoryTool, SetMemoryToolHandler],
  [SetUserInstructionsTool, SetUserInstructionsToolHandler],
  [ChatListTool, ChatListToolHandler],
  [ChatReadTool, ChatReadToolHandler],
  [ChatGrepTool, ChatGrepToolHandler],
];

export const TOOL_HANDLER_PROVIDERS: Provider[] = TOOL_HANDLER_PAIRS.map(
  ([, handler]) => handler,
);

export const TOOL_HANDLER_ENTRIES_PROVIDER: Provider = {
  provide: TOOL_HANDLER_ENTRIES,
  useFactory: (...handlers: ToolExecutionHandler[]): ToolHandlerEntry[] =>
    TOOL_HANDLER_PAIRS.map(([tool], i) => [tool, handlers[i]]),
  inject: TOOL_HANDLER_PAIRS.map(([, handler]) => handler),
};
