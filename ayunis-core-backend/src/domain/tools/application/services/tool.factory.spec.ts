import { CreateFileTool } from 'src/domain/tools/domain/tools/create-file-tool.entity';
import { ToolFactory } from './tool.factory';
import { ToolInvalidContextError } from 'src/domain/tools/application/tools.errors';
import {
  HttpToolConfig,
  HttpToolMethod,
  HttpTool,
} from 'src/domain/tools/domain/tools/http-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import type { UUID } from 'crypto';
import { InternetSearchTool } from 'src/domain/tools/domain/tools/internet-search-tool.entity';
import { SourceQueryTool } from 'src/domain/tools/domain/tools/source-query-tool.entity';
import { WebsiteContentTool } from 'src/domain/tools/domain/tools/website-content-tool.entity';
import { CreateSkillTool } from 'src/domain/tools/domain/tools/create-skill-tool.entity';
import { EditSkillTool } from 'src/domain/tools/domain/tools/edit-skill-tool.entity';
import { KnowledgeQueryTool } from 'src/domain/tools/domain/tools/knowledge-query-tool.entity';
import { KnowledgeGetTextTool } from 'src/domain/tools/domain/tools/knowledge-get-text-tool.entity';
import { CreateDocumentTool } from 'src/domain/tools/domain/tools/create-document-tool.entity';
import { UpdateDocumentTool } from 'src/domain/tools/domain/tools/update-document-tool.entity';
import { GenerateImageTool } from 'src/domain/tools/domain/tools/generate-image-tool.entity';
import { MapTool } from 'src/domain/tools/domain/tools/map-tool.entity';
import { FinishRoutineTool } from 'src/domain/tools/domain/tools/finish-routine-tool.entity';
import {
  SendNotificationOrigin,
  SendNotificationTool,
} from 'src/domain/tools/domain/tools/send-notification-tool.entity';
import { randomUUID } from 'crypto';

describe('ToolFactory', () => {
  let factory: ToolFactory;

  beforeEach(() => {
    factory = new ToolFactory();
  });

  describe('createTool', () => {
    it('should create an HttpTool from HttpToolConfig', () => {
      const config = new HttpToolConfig({
        displayName: 'Test HTTP Tool',
        description: 'A test HTTP tool for testing purposes',
        userId: '123' as UUID,
        method: HttpToolMethod.GET,
        endpointUrl: 'https://api.example.com/test',
      });

      const tool = factory.createTool({
        type: ToolType.HTTP,
        config,
      }) as HttpTool;

      expect(tool).toBeInstanceOf(HttpTool);
      expect(tool.name).toBe('http_test_http_tool');
      expect(tool.config).toBe(config);
    });

    it('should create an InternetSearchTool', () => {
      const tool = factory.createTool({ type: ToolType.INTERNET_SEARCH });
      expect(tool).toBeInstanceOf(InternetSearchTool);
    });

    it('should create an SourceQueryTool', () => {
      const tool = factory.createTool({
        type: ToolType.SOURCE_QUERY,
        context: [],
      });
      expect(tool).toBeInstanceOf(SourceQueryTool);
    });

    it('should create a WebsiteContentTool', () => {
      const tool = factory.createTool({ type: ToolType.WEBSITE_CONTENT });
      expect(tool).toBeInstanceOf(WebsiteContentTool);
    });

    it('should create a CreateSkillTool', () => {
      const tool = factory.createTool({ type: ToolType.CREATE_SKILL });
      expect(tool).toBeInstanceOf(CreateSkillTool);
    });

    it('should create an EditSkillTool', () => {
      const tool = factory.createTool({
        type: ToolType.EDIT_SKILL,
        context: new Map([['user__my-skill', randomUUID()]]),
      });
      expect(tool).toBeInstanceOf(EditSkillTool);
    });

    it('should create a KnowledgeQueryTool', () => {
      const context = [{ id: randomUUID(), name: 'Test KB' }];
      const tool = factory.createTool({
        type: ToolType.KNOWLEDGE_QUERY,
        context,
      });
      expect(tool).toBeInstanceOf(KnowledgeQueryTool);
    });

    it('should create a KnowledgeGetTextTool', () => {
      const context = [{ id: randomUUID(), name: 'Test KB' }];
      const tool = factory.createTool({
        type: ToolType.KNOWLEDGE_GET_TEXT,
        context,
      });
      expect(tool).toBeInstanceOf(KnowledgeGetTextTool);
    });

    it('should create a CreateDocumentTool', () => {
      const tool = factory.createTool({ type: ToolType.CREATE_DOCUMENT });
      expect(tool).toBeInstanceOf(CreateDocumentTool);
      expect(tool.name).toBe(ToolType.CREATE_DOCUMENT);
    });

    it('should create an UpdateDocumentTool', () => {
      const tool = factory.createTool({ type: ToolType.UPDATE_DOCUMENT });
      expect(tool).toBeInstanceOf(UpdateDocumentTool);
      expect(tool.name).toBe(ToolType.UPDATE_DOCUMENT);
    });

    it('should create a GenerateImageTool', () => {
      const tool = factory.createTool({ type: ToolType.GENERATE_IMAGE });
      expect(tool).toBeInstanceOf(GenerateImageTool);
      expect(tool.name).toBe(ToolType.GENERATE_IMAGE);
    });

    it('should create a MapTool', () => {
      const tool = factory.createTool({ type: ToolType.MAP });
      expect(tool).toBeInstanceOf(MapTool);
      expect(tool.name).toBe(ToolType.MAP);
    });

    it('should create a FinishRoutineTool', () => {
      const tool = factory.createTool({ type: ToolType.FINISH_ROUTINE });
      expect(tool).toBeInstanceOf(FinishRoutineTool);
      expect(tool.name).toBe(ToolType.FINISH_ROUTINE);
    });

    it('should throw error for unsupported tool type', () => {
      expect(() =>
        factory.createTool({ type: 'UNSUPPORTED' as unknown as ToolType }),
      ).toThrow('Invalid tool type: UNSUPPORTED');
    });

    it('should throw ToolInvalidContextError when activate_skill context is null', () => {
      expect(() =>
        factory.createTool({
          type: ToolType.ACTIVATE_SKILL,
          context: null,
        }),
      ).toThrow('Invalid context for tool');
    });

    it('should throw error for invalid config type', () => {
      const invalidConfig = {
        displayName: 'Test Tool',
      } as unknown as HttpToolConfig;

      expect(() =>
        factory.createTool({ type: ToolType.HTTP, config: invalidConfig }),
      ).toThrow('Invalid config for tool: HTTP');
    });
  });

  describe('supportedToolTypes', () => {
    it('should return all supported tool types', () => {
      const types = factory.supportedToolTypes();

      expect(types).toContain(ToolType.HTTP);
      expect(types).toContain(ToolType.SOURCE_QUERY);
      expect(types).toContain(ToolType.SOURCE_GET_TEXT);
      expect(types).toContain(ToolType.INTERNET_SEARCH);
      expect(types).toContain(ToolType.WEBSITE_CONTENT);
      expect(types).toContain(ToolType.SEND_EMAIL);
      expect(types).toContain(ToolType.EXCEL_READ_RANGE);
      expect(types).toContain(ToolType.EXCEL_EDIT_WORKSHEET);
      expect(types).toContain(ToolType.EXCEL_DELETE_WORKSHEET);
      expect(types).toContain(ToolType.CREATE_CALENDAR_EVENT);
      expect(types).toContain(ToolType.CREATE_FILE);
      expect(types).toContain(ToolType.CODE_EXECUTION);
      expect(types).toContain(ToolType.MCP_TOOL);
      expect(types).toContain(ToolType.MCP_RESOURCE);
      expect(types).toContain(ToolType.MCP_PROMPT);
      expect(types).toContain(ToolType.BAR_CHART);
      expect(types).toContain(ToolType.LINE_CHART);
      expect(types).toContain(ToolType.PIE_CHART);
      expect(types).toContain(ToolType.MAP);

      expect(types).toContain(ToolType.ACTIVATE_SKILL);
      expect(types).toContain(ToolType.CREATE_SKILL);
      expect(types).toContain(ToolType.EDIT_SKILL);
      expect(types).toContain(ToolType.KNOWLEDGE_QUERY);
      expect(types).toContain(ToolType.KNOWLEDGE_GET_TEXT);
      expect(types).toContain(ToolType.RECORDING_SEARCH);
      expect(types).toContain(ToolType.RECORDING_LIST);
      expect(types).toContain(ToolType.RECORDING_LIST_TURNS);
      expect(types).toContain(ToolType.OPARL_SEARCH);
      expect(types).toContain(ToolType.OPARL_GET);
      expect(types).toContain(ToolType.OPARL_READ_FILE);
      expect(types).toContain(ToolType.OPARL_LIST);
      expect(types).toContain(ToolType.CREATE_DOCUMENT);
      expect(types).toContain(ToolType.UPDATE_DOCUMENT);
      expect(types).toContain(ToolType.EDIT_DOCUMENT);
      expect(types).toContain(ToolType.READ_DOCUMENT);
      expect(types).toContain(ToolType.GENERATE_IMAGE);
      expect(types).toContain(ToolType.CREATE_DIAGRAM);
      expect(types).toContain(ToolType.UPDATE_DIAGRAM);
      expect(types).toContain(ToolType.CREATE_SPREADSHEET);
      expect(types).toContain(ToolType.UPDATE_SPREADSHEET);
      expect(types).toContain(ToolType.CREATE_JSX);
      expect(types).toContain(ToolType.UPDATE_JSX);
      expect(types).toContain(ToolType.EDIT_JSX);
      expect(types).toContain(ToolType.READ_JSX);
      expect(types).toContain(ToolType.CREATE_DECK);
      expect(types).toContain(ToolType.EDIT_DECK);
      expect(types).toContain(ToolType.READ_DECK);
      expect(types).toContain(ToolType.INSPECT_DATA);
      expect(types).toContain(ToolType.MARKETPLACE_SEARCH);
      expect(types).toContain(ToolType.INSTALL_MARKETPLACE_SKILL);
      expect(types).toContain(ToolType.GET_MEMORY);
      expect(types).toContain(ToolType.SET_MEMORY);
      expect(types).toContain(ToolType.CHAT_LIST);
      expect(types).toContain(ToolType.CHAT_READ);
      expect(types).toContain(ToolType.CHAT_GREP);
      expect(types).toContain(ToolType.FINISH_ROUTINE);
      expect(types).toContain(ToolType.SEND_NOTIFICATION);
      expect(types).toContain(ToolType.ADD_ANONYMIZATION_EXCEPTION);
      expect(types).toContain(ToolType.LOAD_TOOLS);

      expect(types).toHaveLength(70);
    });
  });
});

describe('create_file factory registration', () => {
  it('creates a file tool without configuration', () => {
    const tool = new ToolFactory().createTool({ type: ToolType.CREATE_FILE });
    expect(tool).toBeInstanceOf(CreateFileTool);
  });
});

describe('send_notification factory registration', () => {
  it('creates the tool for the routine a run belongs to', () => {
    const origin = new SendNotificationOrigin(
      '44444444-4444-4444-8444-444444444444',
    );
    const tool = new ToolFactory().createTool({
      type: ToolType.SEND_NOTIFICATION,
      context: origin,
    });
    expect(tool).toBeInstanceOf(SendNotificationTool);
    expect((tool as SendNotificationTool).origin).toBe(origin);
  });

  it('refuses to create it without the routine origin', () => {
    expect(() =>
      new ToolFactory().createTool({ type: ToolType.SEND_NOTIFICATION }),
    ).toThrow(ToolInvalidContextError);
  });
});
