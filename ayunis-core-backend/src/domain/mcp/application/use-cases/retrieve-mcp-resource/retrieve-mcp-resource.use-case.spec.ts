import {
  createLoggerMock,
  type LoggerMock,
} from 'src/common/testing/logger.mock';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { RetrieveMcpResourceUseCase } from './retrieve-mcp-resource.use-case';
import { RetrieveMcpResourceCommand } from './retrieve-mcp-resource.command';
import { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import { McpClientService } from 'src/domain/mcp/application/services/mcp-client.service';
import { ContextService } from 'src/common/context/services/context.service';
import { ValidateIntegrationAccessService } from 'src/domain/mcp/application/services/validate-integration-access.service';
import {
  McpIntegrationNotFoundError,
  McpIntegrationAccessDeniedError,
  McpIntegrationDisabledError,
  McpUnauthenticatedError,
  UnexpectedMcpError,
} from 'src/domain/mcp/application/mcp.errors';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain/integrations/predefined-mcp-integration.entity';
import { PredefinedMcpIntegrationSlug } from 'src/domain/mcp/domain/value-objects/predefined-mcp-integration-slug.enum';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';

describe('RetrieveMcpResourceUseCase', () => {
  let logger: LoggerMock;
  let useCase: RetrieveMcpResourceUseCase;
  let repository: jest.Mocked<McpIntegrationsRepositoryPort>;
  let mcpClientService: jest.Mocked<McpClientService>;
  let contextService: jest.Mocked<ContextService>;

  const mockOrgId = randomUUID();
  const mockUserId = randomUUID();
  const mockIntegrationId = randomUUID();
  const mockResourceUri = 'dataset://sales-data.csv';

  const buildIntegration = (
    overrides: Partial<
      ConstructorParameters<typeof PredefinedMcpIntegration>[0]
    > = {},
  ) =>
    new PredefinedMcpIntegration({
      id: overrides.id ?? mockIntegrationId,
      name: overrides.name ?? 'Test Integration',
      orgId: overrides.orgId ?? mockOrgId,
      slug: overrides.slug ?? PredefinedMcpIntegrationSlug.TEST,
      serverUrl: overrides.serverUrl ?? 'https://registry.example.com/mcp',
      auth: overrides.auth ?? new NoAuthMcpIntegrationAuth(),
      enabled: overrides.enabled ?? true,
      connectionStatus: overrides.connectionStatus,
      lastConnectionError: overrides.lastConnectionError,
      lastConnectionCheck: overrides.lastConnectionCheck,
      createdAt: overrides.createdAt,
      updatedAt: overrides.updatedAt,
    });

  beforeAll(async () => {
    logger = createLoggerMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RetrieveMcpResourceUseCase,
        ValidateIntegrationAccessService,
        {
          provide: McpIntegrationsRepositoryPort,
          useValue: {
            findById: jest.fn(),
          },
        },
        {
          provide: McpClientService,
          useValue: {
            readResource: jest.fn(),
          },
        },
        {
          provide: ContextService,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(RetrieveMcpResourceUseCase);
    repository = module.get(McpIntegrationsRepositoryPort);
    mcpClientService = module.get(McpClientService);
    contextService = module.get(ContextService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('returns every content item of the resource', async () => {
      const integration = buildIntegration();
      const mockResponse = {
        contents: [
          {
            uri: mockResourceUri,
            mimeType: 'text/plain',
            text: 'file-content',
          },
          {
            uri: 'dataset://report.pdf',
            mimeType: 'application/pdf',
            blob: 'JVBERi0=',
          },
        ],
      };

      contextService.get.mockImplementation((key?: string | symbol) => {
        if (key === 'orgId') return mockOrgId;
        if (key === 'userId') return mockUserId;
        return undefined;
      });
      repository.findById.mockResolvedValue(integration);
      mcpClientService.readResource.mockResolvedValue(mockResponse);

      const result = await useCase.execute(
        new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
      );

      expect(result).toEqual(mockResponse);
      expect(mcpClientService.readResource).toHaveBeenCalledWith(
        integration,
        mockResourceUri,
        undefined,
        mockUserId,
        undefined,
      );
      expect(logger.log).toHaveBeenCalledWith(
        {
          integrationId: mockIntegrationId,
          url: mockResourceUri,
          input: undefined,
        },
        'retrieveMcpResource',
      );
    });

    it('passes parameters through to client service with userId', async () => {
      const integration = buildIntegration();
      const parameters = { id: '123', locale: 'en' };

      contextService.get.mockImplementation((key?: string | symbol) => {
        if (key === 'orgId') return mockOrgId;
        if (key === 'userId') return mockUserId;
        return undefined;
      });
      repository.findById.mockResolvedValue(integration);
      mcpClientService.readResource.mockResolvedValue({
        contents: [
          { uri: mockResourceUri, mimeType: 'application/json', text: '{}' },
        ],
      });

      await useCase.execute(
        new RetrieveMcpResourceCommand(
          mockIntegrationId,
          mockResourceUri,
          parameters,
        ),
      );

      expect(mcpClientService.readResource).toHaveBeenCalledWith(
        integration,
        mockResourceUri,
        parameters,
        mockUserId,
        undefined,
      );
    });

    it('throws McpIntegrationNotFoundError when integration missing', async () => {
      contextService.get.mockReturnValue(mockOrgId);
      repository.findById.mockResolvedValue(null);

      await expect(
        useCase.execute(
          new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
        ),
      ).rejects.toThrow(McpIntegrationNotFoundError);

      expect(mcpClientService.readResource).not.toHaveBeenCalled();
    });

    it('throws McpIntegrationAccessDeniedError for different organization', async () => {
      const integration = buildIntegration({ orgId: randomUUID() });

      contextService.get.mockReturnValue(mockOrgId);
      repository.findById.mockResolvedValue(integration);

      await expect(
        useCase.execute(
          new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
        ),
      ).rejects.toThrow(McpIntegrationAccessDeniedError);

      expect(mcpClientService.readResource).not.toHaveBeenCalled();
    });

    it('throws McpIntegrationDisabledError when integration disabled', async () => {
      const integration = buildIntegration({ enabled: false });

      contextService.get.mockReturnValue(mockOrgId);
      repository.findById.mockResolvedValue(integration);

      await expect(
        useCase.execute(
          new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
        ),
      ).rejects.toThrow(McpIntegrationDisabledError);

      expect(mcpClientService.readResource).not.toHaveBeenCalled();
    });

    it('throws McpUnauthenticatedError when orgId missing', async () => {
      contextService.get.mockReturnValue(undefined);

      await expect(
        useCase.execute(
          new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
        ),
      ).rejects.toThrow(McpUnauthenticatedError);

      expect(repository.findById).not.toHaveBeenCalled();
    });

    it('wraps unexpected errors in UnexpectedMcpError', async () => {
      const integration = buildIntegration();
      const unexpectedError = new Error('Network failure');

      contextService.get.mockReturnValue(mockOrgId);
      repository.findById.mockResolvedValue(integration);
      mcpClientService.readResource.mockRejectedValue(unexpectedError);

      await expect(
        useCase.execute(
          new RetrieveMcpResourceCommand(mockIntegrationId, mockResourceUri),
        ),
      ).rejects.toThrow(UnexpectedMcpError);

      expect(logger.error).toHaveBeenCalledWith(
        {
          integrationId: mockIntegrationId,
          url: mockResourceUri,
          error: 'Network failure',
        },
        'retrieveMcpResourceFailed',
      );
    });
  });
});
