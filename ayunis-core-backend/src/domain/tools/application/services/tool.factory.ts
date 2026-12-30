import { CreateFileTool } from 'src/domain/tools/domain/tools/create-file-tool.entity';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolConfig } from 'src/domain/tools/domain/tool-config.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import {
  HttpToolConfig,
  HttpTool,
} from 'src/domain/tools/domain/tools/http-tool.entity';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { WebsiteContentTool } from 'src/domain/tools/domain/tools/website-content-tool.entity';
import { SourceQueryTool } from 'src/domain/tools/domain/tools/source-query-tool.entity';
import { SourceGetTextTool } from 'src/domain/tools/domain/tools/source-get-text-tool.entity';
import {
  ToolInvalidConfigError,
  ToolInvalidContextError,
  ToolInvalidTypeError,
} from 'src/domain/tools/application/tools.errors';
import { Source } from 'src/domain/sources/domain/source.entity';
import { SendEmailTool } from 'src/domain/tools/domain/tools/send-email-tool.entity';
import { CreateCalendarEventTool } from 'src/domain/tools/domain/tools/create-calendar-event-tool.entity';
import { CodeExecutionTool } from 'src/domain/tools/domain/tools/code-execution-tool.entity';
import { BarChartTool } from 'src/domain/tools/domain/tools/bar-chart-tool.entity';
import { LineChartTool } from 'src/domain/tools/domain/tools/line-chart-tool.entity';
import { PieChartTool } from 'src/domain/tools/domain/tools/pie-chart-tool.entity';
import { DataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import { ActivateSkillTool } from 'src/domain/tools/domain/tools/activate-skill-tool.entity';
import { ActivateMcpTool } from 'src/domain/tools/domain/tools/activate-mcp-tool.entity';
import { RequestEnvironmentTool } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import {
  LoadableToolGroups,
  LoadToolsTool,
} from 'src/domain/tools/domain/tools/load-tools-tool.entity';
import { CreateSkillTool } from 'src/domain/tools/domain/tools/create-skill-tool.entity';
import { EditSkillTool } from 'src/domain/tools/domain/tools/edit-skill-tool.entity';
import { KnowledgeQueryTool } from 'src/domain/tools/domain/tools/knowledge-query-tool.entity';
import { KnowledgeGetTextTool } from 'src/domain/tools/domain/tools/knowledge-get-text-tool.entity';
import {
  RecordingSearchScope,
  RecordingSearchTool,
} from 'src/domain/tools/domain/tools/recording-search-tool.entity';
import { RecordingListTool } from 'src/domain/tools/domain/tools/recording-list-tool.entity';
import { RecordingListTurnsTool } from 'src/domain/tools/domain/tools/recording-list-turns-tool.entity';
import { OparlToolScope } from 'src/domain/tools/domain/tools/oparl-tool-scope';
import { OparlSearchTool } from 'src/domain/tools/domain/tools/oparl-search-tool.entity';
import { OparlGetTool } from 'src/domain/tools/domain/tools/oparl-get-tool.entity';
import { OparlReadFileTool } from 'src/domain/tools/domain/tools/oparl-read-file-tool.entity';
import { OparlListTool } from 'src/domain/tools/domain/tools/oparl-list-tool.entity';
import type { KnowledgeBaseSummary } from 'src/domain/knowledge-bases/domain/knowledge-base-summary';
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
import { CheckArtifactTool } from 'src/domain/tools/domain/tools/check-artifact-tool.entity';
import { InspectDataTool } from 'src/domain/tools/domain/tools/inspect-data-tool.entity';
import { MapTool } from 'src/domain/tools/domain/tools/map-tool.entity';
import { MarketplaceSearchTool } from 'src/domain/tools/domain/tools/marketplace-search-tool.entity';
import { InstallMarketplaceSkillTool } from 'src/domain/tools/domain/tools/install-marketplace-skill-tool.entity';
import { GetMemoryTool } from 'src/domain/tools/domain/tools/get-memory-tool.entity';
import { SetMemoryTool } from 'src/domain/tools/domain/tools/set-memory-tool.entity';
import { ChatListTool } from 'src/domain/tools/domain/tools/chat-list-tool.entity';
import { ChatReadTool } from 'src/domain/tools/domain/tools/chat-read-tool.entity';
import { ChatGrepTool } from 'src/domain/tools/domain/tools/chat-grep-tool.entity';
import { PastChatScope } from 'src/domain/threads/domain/past-chat-scope';
import { AllowedDomains } from 'src/domain/retrievers/url-retrievers/domain/allowed-domains';
import { FinishRoutineTool } from 'src/domain/tools/domain/tools/finish-routine-tool.entity';
import { CreateRoutineTool } from 'src/domain/tools/domain/tools/create-routine-tool.entity';
import { EditRoutineTool } from 'src/domain/tools/domain/tools/edit-routine-tool.entity';
import { AddAnonymizationExceptionTool } from 'src/domain/tools/domain/tools/add-anonymization-exception-tool.entity';
import {
  SendNotificationOrigin,
  SendNotificationTool,
} from 'src/domain/tools/domain/tools/send-notification-tool.entity';
import { OutlookReadEmailTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-email-tool.entity';
import { AskUserTool } from 'src/domain/tools/domain/tools/ask-user-tool.entity';
import { SetUserInstructionsTool } from 'src/domain/tools/domain/tools/set-user-instructions-tool.entity';
import { OutlookReadAttachmentTool } from 'src/domain/tools/domain/tools/outlook/outlook-read-attachment-tool.entity';
import { OutlookDraftEmailTool } from 'src/domain/tools/domain/tools/outlook/outlook-draft-email-tool.entity';
import { OutlookMoveEmailToComposerTool } from 'src/domain/tools/domain/tools/outlook/outlook-move-email-to-composer-tool.entity';
import { OutlookSaveEmailToDraftTool } from 'src/domain/tools/domain/tools/outlook/outlook-save-email-to-draft-tool.entity';
import { ExcelReadRangeTool } from 'src/domain/tools/domain/tools/excel/excel-read-range-tool.entity';
import { ExcelEditWorksheetTool } from 'src/domain/tools/domain/tools/excel/excel-edit-worksheet-tool.entity';
import { ExcelDeleteWorksheetTool } from 'src/domain/tools/domain/tools/excel/excel-delete-worksheet-tool.entity';

type ToolCreator = (params: { config?: ToolConfig; context?: unknown }) => Tool;

const SIMPLE_TOOLS: Record<string, () => Tool> = {
  [ToolType.CREATE_FILE]: () => new CreateFileTool(),
  [ToolType.SEND_EMAIL]: () => new SendEmailTool(),
  [ToolType.CREATE_CALENDAR_EVENT]: () => new CreateCalendarEventTool(),
  [ToolType.BAR_CHART]: () => new BarChartTool(),
  [ToolType.LINE_CHART]: () => new LineChartTool(),
  [ToolType.PIE_CHART]: () => new PieChartTool(),
  [ToolType.MAP]: () => new MapTool(),
  [ToolType.CREATE_SKILL]: () => new CreateSkillTool(),
  [ToolType.CREATE_DOCUMENT]: () => new CreateDocumentTool(),
  [ToolType.UPDATE_DOCUMENT]: () => new UpdateDocumentTool(),
  [ToolType.EDIT_DOCUMENT]: () => new EditDocumentTool(),
  [ToolType.READ_DOCUMENT]: () => new ReadDocumentTool(),
  [ToolType.GENERATE_IMAGE]: () => new GenerateImageTool(),
  [ToolType.CREATE_DIAGRAM]: () => new CreateDiagramTool(),
  [ToolType.UPDATE_DIAGRAM]: () => new UpdateDiagramTool(),
  [ToolType.CREATE_SPREADSHEET]: () => new CreateSpreadsheetTool(),
  [ToolType.UPDATE_SPREADSHEET]: () => new UpdateSpreadsheetTool(),
  [ToolType.CREATE_JSX]: () => new CreateJsxTool(),
  [ToolType.UPDATE_JSX]: () => new UpdateJsxTool(),
  [ToolType.EDIT_JSX]: () => new EditJsxTool(),
  [ToolType.READ_JSX]: () => new ReadJsxTool(),
  [ToolType.CREATE_DECK]: () => new CreateDeckTool(),
  [ToolType.EDIT_DECK]: () => new EditDeckTool(),
  [ToolType.READ_DECK]: () => new ReadDeckTool(),
  [ToolType.INSPECT_DATA]: () => new InspectDataTool(),
  [ToolType.CHECK_ARTIFACT]: () => new CheckArtifactTool(),
  [ToolType.MARKETPLACE_SEARCH]: () => new MarketplaceSearchTool(),
  [ToolType.INSTALL_MARKETPLACE_SKILL]: () => new InstallMarketplaceSkillTool(),
  [ToolType.GET_MEMORY]: () => new GetMemoryTool(),
  [ToolType.SET_MEMORY]: () => new SetMemoryTool(),
  [ToolType.ASK_USER]: () => new AskUserTool(),
  [ToolType.SET_USER_INSTRUCTIONS]: () => new SetUserInstructionsTool(),
  [ToolType.FINISH_ROUTINE]: () => new FinishRoutineTool(),
  [ToolType.CREATE_ROUTINE]: () => new CreateRoutineTool(),
  [ToolType.OUTLOOK_READ_EMAIL]: () => new OutlookReadEmailTool(),
  [ToolType.OUTLOOK_READ_ATTACHMENT]: () => new OutlookReadAttachmentTool(),
  [ToolType.OUTLOOK_DRAFT_EMAIL]: () => new OutlookDraftEmailTool(),
  [ToolType.OUTLOOK_MOVE_EMAIL_TO_COMPOSER]: () =>
    new OutlookMoveEmailToComposerTool(),
  [ToolType.OUTLOOK_SAVE_EMAIL_TO_DRAFT]: () =>
    new OutlookSaveEmailToDraftTool(),
  [ToolType.EXCEL_READ_RANGE]: () => new ExcelReadRangeTool(),
  [ToolType.EXCEL_EDIT_WORKSHEET]: () => new ExcelEditWorksheetTool(),
  [ToolType.EXCEL_DELETE_WORKSHEET]: () => new ExcelDeleteWorksheetTool(),
  [ToolType.ADD_ANONYMIZATION_EXCEPTION]: () =>
    new AddAnonymizationExceptionTool(),
};

const WEB_TOOLS: Record<string, ToolCreator> = {
  [ToolType.INTERNET_SEARCH]: (p) =>
    new InternetSearchTool(
      optionalAllowedDomains(p.context, ToolType.INTERNET_SEARCH),
    ),
  [ToolType.WEBSITE_CONTENT]: (p) =>
    new WebsiteContentTool(
      optionalAllowedDomains(p.context, ToolType.WEBSITE_CONTENT),
    ),
};

const OPARL_TOOL_CLASSES = {
  [ToolType.OPARL_SEARCH]: OparlSearchTool,
  [ToolType.OPARL_GET]: OparlGetTool,
  [ToolType.OPARL_READ_FILE]: OparlReadFileTool,
  [ToolType.OPARL_LIST]: OparlListTool,
};

const OPARL_TOOLS: Record<string, ToolCreator> = Object.fromEntries(
  Object.entries(OPARL_TOOL_CLASSES).map(([type, ToolClass]) => [
    type,
    (p: { context?: unknown }) =>
      new ToolClass(requireOparlToolScope(p.context, type as ToolType)),
  ]),
);

const RECORDING_TOOLS: Record<string, ToolCreator> = {
  [ToolType.RECORDING_SEARCH]: (p) =>
    new RecordingSearchTool(
      requireRecordingSearchScope(p.context, ToolType.RECORDING_SEARCH),
    ),
  [ToolType.RECORDING_LIST]: (p) =>
    new RecordingListTool(
      requireRecordingSearchScope(p.context, ToolType.RECORDING_LIST),
    ),
  [ToolType.RECORDING_LIST_TURNS]: (p) =>
    new RecordingListTurnsTool(
      requireRecordingSearchScope(p.context, ToolType.RECORDING_LIST_TURNS),
    ),
};

const ACTIVATION_TOOLS: Record<string, ToolCreator> = {
  [ToolType.ACTIVATE_SKILL]: (p) =>
    new ActivateSkillTool(
      requireMapContext(p.context, ToolType.ACTIVATE_SKILL),
    ),
  [ToolType.LOAD_TOOLS]: (p) =>
    new LoadToolsTool(requireLoadableToolGroups(p.context)),
  [ToolType.ACTIVATE_MCP]: (p) =>
    new ActivateMcpTool(
      requireMapContext<UUID>(p.context, ToolType.ACTIVATE_MCP),
    ),
  [ToolType.REQUEST_ENVIRONMENT]: (p) =>
    new RequestEnvironmentTool(
      requireMapContext<UUID>(p.context, ToolType.REQUEST_ENVIRONMENT),
    ),
};

@Injectable()
export class ToolFactory {
  private readonly creators: Record<string, ToolCreator>;

  constructor() {
    this.creators = {
      ...SIMPLE_TOOLS,
      ...WEB_TOOLS,
      ...OPARL_TOOLS,
      ...RECORDING_TOOLS,
      ...ACTIVATION_TOOLS,
      [ToolType.HTTP]: (p) => this.createHttpTool(p.config),
      [ToolType.SOURCE_QUERY]: (p) =>
        new SourceQueryTool(
          requireArrayContext(p.context, Source, ToolType.SOURCE_QUERY),
        ),
      [ToolType.SOURCE_GET_TEXT]: (p) =>
        new SourceGetTextTool(
          requireArrayContext(p.context, Source, ToolType.SOURCE_GET_TEXT),
        ),
      [ToolType.CODE_EXECUTION]: (p) =>
        new CodeExecutionTool(
          requireArrayContext(p.context, DataSource, ToolType.CODE_EXECUTION),
        ),
      [ToolType.EDIT_SKILL]: (p) =>
        new EditSkillTool(requireMapContext(p.context, ToolType.EDIT_SKILL)),
      [ToolType.EDIT_ROUTINE]: (p) =>
        new EditRoutineTool(
          requireMapContext(p.context, ToolType.EDIT_ROUTINE),
        ),
      [ToolType.KNOWLEDGE_QUERY]: (p) =>
        new KnowledgeQueryTool(
          requireKnowledgeBaseContext(p.context, ToolType.KNOWLEDGE_QUERY),
        ),
      [ToolType.KNOWLEDGE_GET_TEXT]: (p) =>
        new KnowledgeGetTextTool(
          requireKnowledgeBaseContext(p.context, ToolType.KNOWLEDGE_GET_TEXT),
        ),
      [ToolType.SEND_NOTIFICATION]: (p) =>
        new SendNotificationTool(requireSendNotificationOrigin(p.context)),
      [ToolType.CHAT_LIST]: (p) =>
        new ChatListTool(requirePastChatScope(p.context, ToolType.CHAT_LIST)),
      [ToolType.CHAT_READ]: (p) =>
        new ChatReadTool(requirePastChatScope(p.context, ToolType.CHAT_READ)),
      [ToolType.CHAT_GREP]: (p) =>
        new ChatGrepTool(requirePastChatScope(p.context, ToolType.CHAT_GREP)),
    };
  }

  createTool(params: {
    type: ToolType;
    config?: ToolConfig;
    context?: unknown;
  }): Tool {
    const creator = this.creators[params.type];
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- runtime guard: noUncheckedIndexedAccess is not enabled
    if (!creator) {
      throw new ToolInvalidTypeError({ toolType: params.type });
    }
    return creator(params);
  }

  supportedToolTypes(): string[] {
    return Object.values(ToolType);
  }

  private createHttpTool(config?: ToolConfig): HttpTool {
    if (config instanceof HttpToolConfig) {
      return new HttpTool(config);
    }
    throw new ToolInvalidConfigError({
      toolName: 'HTTP',
      metadata: {
        configType: config?.constructor.name ?? 'null',
      },
    });
  }
}

function contextTypeName(context: unknown): string {
  if (context === null || context === undefined) return 'null';
  return (
    (context as { constructor?: { name?: string } }).constructor?.name ?? 'null'
  );
}

function requireArrayContext<T>(
  context: unknown,
  itemType: abstract new (...args: never[]) => T,
  toolType: ToolType,
): T[] {
  if (
    context &&
    context instanceof Array &&
    context.every((item: unknown) => item instanceof itemType)
  ) {
    return context as T[];
  }
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function isKnowledgeBaseSummary(item: unknown): item is KnowledgeBaseSummary {
  return (
    typeof item === 'object' &&
    item !== null &&
    'id' in item &&
    typeof (item as Record<string, unknown>).id === 'string' &&
    'name' in item &&
    typeof (item as Record<string, unknown>).name === 'string'
  );
}

function requireKnowledgeBaseContext(
  context: unknown,
  toolType: ToolType,
): KnowledgeBaseSummary[] {
  if (
    context &&
    context instanceof Array &&
    context.every(isKnowledgeBaseSummary)
  ) {
    return context;
  }
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requireMapContext<V extends string = string>(
  context: unknown,
  toolType: ToolType,
): Map<string, V> {
  if (context instanceof Map) {
    return context as Map<string, V>;
  }
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function optionalAllowedDomains(
  context: unknown,
  toolType: ToolType,
): AllowedDomains | undefined {
  if (context === undefined || context instanceof AllowedDomains) {
    return context;
  }
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requireRecordingSearchScope(
  context: unknown,
  toolType: ToolType,
): RecordingSearchScope {
  if (context instanceof RecordingSearchScope) return context;
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requireOparlToolScope(
  context: unknown,
  toolType: ToolType,
): OparlToolScope {
  if (context instanceof OparlToolScope) return context;
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requireLoadableToolGroups(context: unknown): LoadableToolGroups {
  if (context instanceof LoadableToolGroups) return context;
  throw new ToolInvalidContextError({
    toolType: ToolType.LOAD_TOOLS,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requireSendNotificationOrigin(
  context: unknown,
): SendNotificationOrigin {
  if (context instanceof SendNotificationOrigin) return context;
  throw new ToolInvalidContextError({
    toolType: ToolType.SEND_NOTIFICATION,
    metadata: { contextType: contextTypeName(context) },
  });
}

function requirePastChatScope(
  context: unknown,
  toolType: ToolType,
): PastChatScope {
  if (context instanceof PastChatScope) return context;
  throw new ToolInvalidContextError({
    toolType,
    metadata: { contextType: contextTypeName(context) },
  });
}
