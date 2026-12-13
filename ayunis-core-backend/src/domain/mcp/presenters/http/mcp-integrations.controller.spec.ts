import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AuthorizeMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/authorize-mcp-oauth/authorize-mcp-oauth.use-case';
import { CompleteMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/complete-mcp-oauth/complete-mcp-oauth.use-case';
import { DisconnectMcpOAuthUseCase } from 'src/domain/mcp/application/use-cases/disconnect-mcp-oauth/disconnect-mcp-oauth.use-case';
import { IsMcpOAuthClientConfiguredUseCase } from 'src/domain/mcp/application/use-cases/is-mcp-oauth-client-configured/is-mcp-oauth-client-configured.use-case';
import { McpIntegrationsController } from './mcp-integrations.controller';
import { McpIntegrationDtoMapper } from './mappers/mcp-integration-dto.mapper';
import { McpIntegrationResponseMapper } from './mappers/mcp-integration-response.mapper';
import { PredefinedConfigDtoMapper } from './mappers/predefined-config-dto.mapper';
import { CreateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/create-mcp-integration/create-mcp-integration.use-case';
import { GetMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integration/get-mcp-integration.use-case';
import { ListOrgMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-org-mcp-integrations/list-org-mcp-integrations.use-case';
import { ListAvailableMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-available-mcp-integrations/list-available-mcp-integrations.use-case';
import { UpdateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/update-mcp-integration/update-mcp-integration.use-case';
import { DeleteMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/delete-mcp-integration/delete-mcp-integration.use-case';
import { EnableMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/enable-mcp-integration/enable-mcp-integration.use-case';
import { DisableMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/disable-mcp-integration/disable-mcp-integration.use-case';
import { ValidateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/validate-mcp-integration/validate-mcp-integration.use-case';
import { ListPredefinedMcpIntegrationConfigsUseCase } from 'src/domain/mcp/application/use-cases/list-predefined-mcp-integration-configs/list-predefined-mcp-integration-configs.use-case';
import { InstallMarketplaceIntegrationUseCase } from 'src/domain/mcp/application/use-cases/install-marketplace-integration/install-marketplace-integration.use-case';
import { DeleteUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/delete-user-mcp-config/delete-user-mcp-config.use-case';
import { SetUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/set-user-mcp-config/set-user-mcp-config.use-case';
import { GetUserMcpConfigUseCase } from 'src/domain/mcp/application/use-cases/get-user-mcp-config/get-user-mcp-config.use-case';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain/integrations/predefined-mcp-integration.entity';
import { aCustomMcpIntegration } from 'src/domain/mcp/testing/mcp-integration.fixtures';
import { PredefinedMcpIntegrationSlug } from 'src/domain/mcp/domain/value-objects/predefined-mcp-integration-slug.enum';
import { McpAuthMethod } from 'src/domain/mcp/domain/value-objects/mcp-auth-method.enum';
import type { CreatePredefinedIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/create-predefined-integration.dto';
import type { CreateCustomIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/create-custom-integration.dto';
import type { UpdateMcpIntegrationDto } from 'src/domain/mcp/presenters/http/dtos/update-mcp-integration.dto';
import { randomUUID } from 'crypto';
import { CustomHeaderMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/custom-header-mcp-integration-auth.entity';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { CredentialFieldType } from 'src/domain/mcp/domain/predefined-mcp-integration-config';

describe('McpIntegrationsController', () => {
  let controller: McpIntegrationsController;
  let createUseCase: jest.Mocked<CreateMcpIntegrationUseCase>;
  let getUseCase: jest.Mocked<GetMcpIntegrationUseCase>;
  let listOrgUseCase: jest.Mocked<ListOrgMcpIntegrationsUseCase>;
  let updateUseCase: jest.Mocked<UpdateMcpIntegrationUseCase>;
  let deleteUseCase: jest.Mocked<DeleteMcpIntegrationUseCase>;
  let enableUseCase: jest.Mocked<EnableMcpIntegrationUseCase>;
  let disableUseCase: jest.Mocked<DisableMcpIntegrationUseCase>;
  let validateUseCase: jest.Mocked<ValidateMcpIntegrationUseCase>;
  let listConfigsUseCase: jest.Mocked<ListPredefinedMcpIntegrationConfigsUseCase>;
  let isOAuthClientConfiguredUseCase: jest.Mocked<IsMcpOAuthClientConfiguredUseCase>;
  let configService: jest.Mocked<Pick<ConfigService, 'get'>>;
  beforeEach(async () => {
    const mockCreateUseCase = {
      execute: jest.fn(),
    };
    const mockGetUseCase = {
      execute: jest.fn(),
    };
    const mockListOrgUseCase = {
      execute: jest.fn(),
    };
    const mockListAvailableUseCase = {
      execute: jest.fn(),
    };
    const mockUpdateUseCase = {
      execute: jest.fn(),
    };
    const mockDeleteUseCase = {
      execute: jest.fn(),
    };
    const mockEnableUseCase = {
      execute: jest.fn(),
    };
    const mockDisableUseCase = {
      execute: jest.fn(),
    };
    const mockValidateUseCase = {
      execute: jest.fn(),
    };
    const mockListConfigsUseCase = {
      execute: jest.fn(),
    };
    const mockInstallMarketplaceUseCase = {
      execute: jest.fn(),
    };
    const mockSetUserConfigUseCase = {
      execute: jest.fn(),
    };
    const mockGetUserConfigUseCase = {
      execute: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [McpIntegrationsController],
      providers: [
        {
          provide: DeleteUserMcpConfigUseCase,
          useValue: { execute: jest.fn() },
        },
        McpIntegrationDtoMapper,
        McpIntegrationResponseMapper,
        PredefinedConfigDtoMapper,
        {
          provide: CreateMcpIntegrationUseCase,
          useValue: mockCreateUseCase,
        },
        {
          provide: GetMcpIntegrationUseCase,
          useValue: mockGetUseCase,
        },
        {
          provide: ListOrgMcpIntegrationsUseCase,
          useValue: mockListOrgUseCase,
        },
        {
          provide: ListAvailableMcpIntegrationsUseCase,
          useValue: mockListAvailableUseCase,
        },
        {
          provide: UpdateMcpIntegrationUseCase,
          useValue: mockUpdateUseCase,
        },
        {
          provide: DeleteMcpIntegrationUseCase,
          useValue: mockDeleteUseCase,
        },
        {
          provide: EnableMcpIntegrationUseCase,
          useValue: mockEnableUseCase,
        },
        {
          provide: DisableMcpIntegrationUseCase,
          useValue: mockDisableUseCase,
        },
        {
          provide: ValidateMcpIntegrationUseCase,
          useValue: mockValidateUseCase,
        },
        {
          provide: ListPredefinedMcpIntegrationConfigsUseCase,
          useValue: mockListConfigsUseCase,
        },
        {
          provide: InstallMarketplaceIntegrationUseCase,
          useValue: mockInstallMarketplaceUseCase,
        },
        {
          provide: SetUserMcpConfigUseCase,
          useValue: mockSetUserConfigUseCase,
        },
        {
          provide: GetUserMcpConfigUseCase,
          useValue: mockGetUserConfigUseCase,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: AuthorizeMcpOAuthUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: CompleteMcpOAuthUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: DisconnectMcpOAuthUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: IsMcpOAuthClientConfiguredUseCase,
          useValue: { execute: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<McpIntegrationsController>(
      McpIntegrationsController,
    );
    createUseCase = module.get(CreateMcpIntegrationUseCase);
    getUseCase = module.get(GetMcpIntegrationUseCase);
    listOrgUseCase = module.get(ListOrgMcpIntegrationsUseCase);
    updateUseCase = module.get(UpdateMcpIntegrationUseCase);
    deleteUseCase = module.get(DeleteMcpIntegrationUseCase);
    enableUseCase = module.get(EnableMcpIntegrationUseCase);
    disableUseCase = module.get(DisableMcpIntegrationUseCase);
    validateUseCase = module.get(ValidateMcpIntegrationUseCase);
    listConfigsUseCase = module.get(ListPredefinedMcpIntegrationConfigsUseCase);
    isOAuthClientConfiguredUseCase = module.get(
      IsMcpOAuthClientConfiguredUseCase,
    );
    configService = module.get(ConfigService);
  });

  describe('createPredefined', () => {
    it('should forward credentials to use case when creating predefined integration', async () => {
      const dto: CreatePredefinedIntegrationDto = {
        slug: PredefinedMcpIntegrationSlug.TEST,
        configValues: [
          {
            name: CredentialFieldType.TOKEN,
            value: 'plain-text-token',
          },
        ],
      };

      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test Integration',
        orgId: '123e4567-e89b-12d3-a456-426614174001',
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new CustomHeaderMcpIntegrationAuth({
          secret: 'encrypted-token',
          headerName: 'Authorization',
        }),
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      createUseCase.execute.mockResolvedValue(mockIntegration as any);

      const result = await controller.createPredefined(dto);

      // Verify use case was called with plaintext credentials
      expect(createUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          slug: PredefinedMcpIntegrationSlug.TEST,
          credentialFields: [
            {
              name: CredentialFieldType.TOKEN,
              value: 'plain-text-token',
            },
          ],
        }),
      );

      // Verify response DTO
      expect(result).toEqual(
        expect.objectContaining({
          id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'Test Integration',
          type: 'predefined',
          hasCredentials: true,
        }),
      );
      expect(result).not.toHaveProperty('credentials');
    });

    it('should handle creation without credentials', async () => {
      const dto: CreatePredefinedIntegrationDto = {
        slug: PredefinedMcpIntegrationSlug.TEST,
        configValues: [],
      };

      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test Integration',
        orgId: '123e4567-e89b-12d3-a456-426614174001',
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      createUseCase.execute.mockResolvedValue(mockIntegration as any);

      const result = await controller.createPredefined(dto);

      // Verify use case was called with empty credential fields
      expect(createUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          slug: PredefinedMcpIntegrationSlug.TEST,
          credentialFields: [],
        }),
      );

      expect(result.hasCredentials).toBe(false);
    });
  });

  describe('createCustom', () => {
    it('allows custom integrations on cloud deployments', async () => {
      configService.get.mockReturnValue(true);
      const dto: CreateCustomIntegrationDto = {
        name: 'Council Archive',
        serverUrl: 'https://archive.example.com/mcp',
        configSchema: {
          orgFields: [],
          userFields: [],
        },
        orgConfigValues: {},
      };
      createUseCase.execute.mockResolvedValue(
        aCustomMcpIntegration({
          name: dto.name,
          serverUrl: dto.serverUrl,
        }),
      );

      const result = await controller.createCustom(dto);

      expect(result.type).toBe('custom');
    });

    it('forwards schema-configured credentials when creating custom integration', async () => {
      const dto: CreateCustomIntegrationDto = {
        name: 'Custom Server',
        serverUrl: 'https://custom.com/mcp',
        configSchema: {
          orgFields: [
            {
              key: 'apiKey',
              label: 'API key',
              type: 'secret',
              headerName: 'X-API-Key',
              required: true,
            },
          ],
          userFields: [],
        },
        orgConfigValues: { apiKey: 'plain-api-key' },
      };

      const mockIntegration = aCustomMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Custom Server',
        orgId: '123e4567-e89b-12d3-a456-426614174001',
        serverUrl: 'https://custom.com/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        configSchema: {
          authType: 'CUSTOM',
          orgFields: dto.configSchema.orgFields,
          userFields: [],
        },
        orgConfigValues: { apiKey: 'encrypted-api-key' },
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      createUseCase.execute.mockResolvedValue(mockIntegration);

      const result = await controller.createCustom(dto);

      expect(createUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Custom Server',
          serverUrl: 'https://custom.com/mcp',
          configSchema: {
            authType: 'CUSTOM',
            orgFields: dto.configSchema.orgFields,
            userFields: [],
          },
          orgConfigValues: { apiKey: 'plain-api-key' },
        }),
      );
      expect(result.type).toBe('custom');
      expect(result.serverUrl).toBe('https://custom.com/mcp');
    });

    it('forwards OAuth schema and static client credentials', async () => {
      const dto = {
        name: 'Council Documents',
        serverUrl: 'https://documents.example.com/mcp',
        configSchema: {
          authType: 'OAUTH' as const,
          orgFields: [],
          userFields: [],
          oauth: {
            clientRegistration: 'static' as const,
            scopes: ['documents:read'],
          },
        },
        orgConfigValues: {},
        oauthClient: {
          clientId: 'ayunis-council-client',
          clientSecret: 'client-secret',
        },
      };
      createUseCase.execute.mockResolvedValue(
        aCustomMcpIntegration({
          name: dto.name,
          serverUrl: dto.serverUrl,
          configSchema: dto.configSchema,
        }),
      );

      isOAuthClientConfiguredUseCase.execute.mockResolvedValue(true);

      const result = await controller.createCustom(dto);

      expect(createUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          configSchema: dto.configSchema,
          oauthClient: dto.oauthClient,
        }),
      );
      expect(result.oauthClientConfigured).toBe(true);
    });
  });

  describe('list', () => {
    it('should return all integrations for organization', async () => {
      const orgId = randomUUID();
      const mockIntegrations = [
        new PredefinedMcpIntegration({
          id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'Predefined',
          orgId,
          slug: PredefinedMcpIntegrationSlug.TEST,
          serverUrl: 'http://localhost:3100/mcp',
          auth: new NoAuthMcpIntegrationAuth(),
          enabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        aCustomMcpIntegration({
          id: '123e4567-e89b-12d3-a456-426614174002',
          name: 'Custom',
          orgId,
          serverUrl: 'https://custom.com/mcp',
          auth: new NoAuthMcpIntegrationAuth(),
          enabled: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      ];

      listOrgUseCase.execute.mockResolvedValue(mockIntegrations);

      const result = await controller.list();

      expect(listOrgUseCase.execute).toHaveBeenCalledWith();
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('predefined');
      expect(result[1].type).toBe('custom');
    });
  });

  describe('listPredefinedConfigs', () => {
    it('should return available predefined configs without server URLs', () => {
      const mockConfigs = [
        {
          slug: PredefinedMcpIntegrationSlug.TEST,
          displayName: 'Test MCP Server',
          description: 'Test integration',
          serverUrl: 'http://localhost:3100/mcp', // Should not be exposed
          authType: McpAuthMethod.BEARER_TOKEN,
          authHeaderName: 'Authorization',
        },
      ];

      listConfigsUseCase.execute.mockReturnValue(mockConfigs);

      const result = controller.listPredefinedConfigs();

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        slug: PredefinedMcpIntegrationSlug.TEST,
        displayName: 'Test MCP Server',
        description: 'Test integration',
        authType: McpAuthMethod.BEARER_TOKEN,
        authHeaderName: 'Authorization',
        credentialFields: [],
      });
      expect(result[0]).not.toHaveProperty('serverUrl');
    });
  });

  describe('getById', () => {
    it('should get integration by ID', async () => {
      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        orgId: randomUUID(),
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      getUseCase.execute.mockResolvedValue(mockIntegration);

      const result = await controller.getById(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(getUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
        }),
      );
      expect(result.id).toBe('123e4567-e89b-12d3-a456-426614174000');
    });
  });

  describe('update', () => {
    it('should delegate update to use case', async () => {
      const dto: UpdateMcpIntegrationDto = {
        name: 'Updated Name',
      };

      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Updated Name',
        orgId: randomUUID(),
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      updateUseCase.execute.mockResolvedValue(mockIntegration);

      await controller.update('123e4567-e89b-12d3-a456-426614174000', dto);

      expect(updateUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
          name: 'Updated Name',
        }),
      );
    });

    it('should forward credential rotation parameters', async () => {
      const dto: UpdateMcpIntegrationDto = {
        credentials: 'new-secret-token',
        authHeaderName: 'X-New-Header',
      };

      updateUseCase.execute.mockResolvedValue(
        aCustomMcpIntegration({
          id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'Custom',
          orgId: randomUUID(),
          serverUrl: 'https://example.com/mcp',
          enabled: true,
          auth: new CustomHeaderMcpIntegrationAuth({
            secret: 'encrypted',
            headerName: 'X-New-Header',
          }),
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );

      await controller.update('123e4567-e89b-12d3-a456-426614174000', dto);

      expect(updateUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
          credentials: 'new-secret-token',
          authHeaderName: 'X-New-Header',
        }),
      );
    });
  });

  describe('delete', () => {
    it('should delete integration and return void', async () => {
      deleteUseCase.execute.mockResolvedValue(undefined);

      const result = await controller.delete(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(deleteUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
        }),
      );
      expect(result).toBeUndefined();
    });
  });

  describe('enable', () => {
    it('should enable integration', async () => {
      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        orgId: randomUUID(),
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        enabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      enableUseCase.execute.mockResolvedValue(mockIntegration);

      const result = await controller.enable(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(enableUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
        }),
      );
      expect(result.enabled).toBe(true);
    });
  });

  describe('disable', () => {
    it('should disable integration', async () => {
      const mockIntegration = new PredefinedMcpIntegration({
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'Test',
        orgId: randomUUID(),
        slug: PredefinedMcpIntegrationSlug.TEST,
        serverUrl: 'http://localhost:3100/mcp',
        auth: new NoAuthMcpIntegrationAuth(),
        enabled: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      disableUseCase.execute.mockResolvedValue(mockIntegration);

      const result = await controller.disable(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(disableUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
        }),
      );
      expect(result.enabled).toBe(false);
    });
  });

  describe('validate', () => {
    it('should validate integration and return capabilities', async () => {
      const mockValidationResult = {
        isValid: true,
        toolCount: 5,
        resourceCount: 3,
        promptCount: 2,
      };

      validateUseCase.execute.mockResolvedValue(mockValidationResult);

      const result = await controller.validate(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(validateUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: '123e4567-e89b-12d3-a456-426614174000',
        }),
      );
      expect(result).toEqual({
        valid: true,
        capabilities: {
          tools: 5,
          resources: 3,
          prompts: 2,
        },
        error: undefined,
      });
    });

    it('should return error message when validation fails', async () => {
      const mockValidationResult = {
        isValid: false,
        errorMessage: 'Connection timeout',
      };

      validateUseCase.execute.mockResolvedValue(mockValidationResult);

      const result = await controller.validate(
        '123e4567-e89b-12d3-a456-426614174000',
      );

      expect(result).toEqual({
        valid: false,
        capabilities: {
          tools: 0,
          resources: 0,
          prompts: 0,
        },
        error: 'Connection timeout',
      });
    });
  });
});
