import { SetUserMcpConfigUseCase } from './set-user-mcp-config.use-case';
import { McpConfigChangedError } from 'src/domain/mcp/application/mcp-credential-verification.error';
import { SetUserMcpConfigCommand } from './set-user-mcp-config.command';
import type { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import type { McpIntegrationUserConfigRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integration-user-config.repository.port';
import type { ContextService } from 'src/common/context/services/context.service';
import { MarketplaceMcpIntegration } from 'src/domain/mcp/domain/integrations/marketplace-mcp-integration.entity';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain/integrations/predefined-mcp-integration.entity';
import { PredefinedMcpIntegrationSlug } from 'src/domain/mcp/domain/value-objects/predefined-mcp-integration-slug.enum';
import { McpIntegrationUserConfig } from 'src/domain/mcp/domain/mcp-integration-user-config.entity';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { SECRET_MASK } from 'src/domain/mcp/domain/value-objects/secret-mask.constant';
import { McpConfigService } from 'src/domain/mcp/application/services/mcp-config.service';
import { McpCapabilityCacheService } from 'src/domain/mcp/application/services/mcp-capability-cache.service';
import type { McpClientService } from 'src/domain/mcp/application/services/mcp-client.service';
import {
  McpAuthenticationError,
  McpIntegrationNotFoundError,
  McpIntegrationNotConfigurableError,
  McpNoUserFieldsError,
  McpIntegrationAccessDeniedError,
  UnexpectedMcpError,
} from 'src/domain/mcp/application/mcp.errors';
import {
  McpInvalidConfigKeysError,
  McpMissingRequiredConfigError,
} from 'src/domain/mcp/domain/mcp.errors';
import type { UUID } from 'crypto';
import type { McpCredentialEncryptionPort } from 'src/domain/mcp/application/ports/mcp-credential-encryption.port';

describe('SetUserMcpConfigUseCase', () => {
  let useCase: SetUserMcpConfigUseCase;
  let integrationRepository: jest.Mocked<McpIntegrationsRepositoryPort>;
  let userConfigRepository: jest.Mocked<McpIntegrationUserConfigRepositoryPort>;
  let credentialEncryption: jest.Mocked<McpCredentialEncryptionPort>;
  let contextService: jest.Mocked<ContextService>;
  let configService: McpConfigService;
  let capabilityCache: McpCapabilityCacheService;
  let mcpClientService: jest.Mocked<
    Pick<McpClientService, 'invalidateConnections' | 'verifyUserConfig'>
  >;

  const userId = '770e8400-e29b-41d4-a716-446655440001' as UUID;
  const orgId = '660e8400-e29b-41d4-a716-446655440001' as UUID;
  const integrationId = '550e8400-e29b-41d4-a716-446655440000' as UUID;

  const createMarketplaceIntegration = (
    userFields: MarketplaceMcpIntegration['configSchema']['userFields'],
  ) =>
    new MarketplaceMcpIntegration({
      id: integrationId,
      orgId,
      name: 'Locaboo Booking',
      serverUrl: 'https://mcp.ayunis.de/locaboo',
      auth: new NoAuthMcpIntegrationAuth({}),
      marketplaceIdentifier: 'locaboo-booking',
      configSchema: {
        authType: 'BEARER_TOKEN',
        orgFields: [
          {
            key: 'orgToken',
            type: 'secret' as const,
            label: 'Default API Token',
            headerName: 'Authorization',
            prefix: 'Bearer ',
            required: true,
          },
        ],
        userFields,
      },
      orgConfigValues: { orgToken: 'encrypted:org-token' },
    });

  beforeEach(() => {
    integrationRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByIds: jest.fn(),
      findAll: jest.fn(),
      findByOrgIdAndSlug: jest.fn(),
      findByOrgIdAndMarketplaceIdentifier: jest.fn(),
      delete: jest.fn(),
    } as jest.Mocked<McpIntegrationsRepositoryPort>;

    userConfigRepository = {
      saveVerified: jest.fn(),
      save: jest.fn(),
      findByIntegrationAndUser: jest.fn(),
      findByIntegrationIdsAndUser: jest.fn(),
      deleteByIntegrationAndUser: jest.fn(),
      deleteByIntegrationId: jest.fn(),
      removeKeysByIntegrationId: jest.fn(),
    };

    credentialEncryption = {
      encrypt: jest.fn(),
      decrypt: jest.fn(),
    };

    contextService = {
      get: jest.fn(),
    } as unknown as jest.Mocked<ContextService>;

    contextService.get.mockImplementation((key?: string | symbol) => {
      if (key === 'userId') return userId;
      if (key === 'orgId') return orgId;
      return undefined;
    });
    credentialEncryption.encrypt.mockImplementation(
      async (plaintext) => `encrypted:${plaintext}`,
    );
    userConfigRepository.saveVerified.mockResolvedValue(true);
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(null);

    configService = new McpConfigService(credentialEncryption);

    capabilityCache = new McpCapabilityCacheService();
    mcpClientService = {
      invalidateConnections: jest.fn(),
      verifyUserConfig: jest.fn(),
    };

    useCase = new SetUserMcpConfigUseCase(
      integrationRepository,
      userConfigRepository,
      contextService,
      configService,
      capabilityCache,
      mcpClientService as unknown as McpClientService,
    );
  });

  it('does not persist a replacement token rejected by the MCP server', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret',
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: true,
      },
    ]);
    const existing = new McpIntegrationUserConfig({
      integrationId,
      userId,
      configValues: { personalToken: 'encrypted:working-personal-token' },
    });
    integrationRepository.findById.mockResolvedValue(integration);
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(existing);
    Object.assign(mcpClientService, {
      verifyUserConfig: jest
        .fn()
        .mockRejectedValue(
          new McpAuthenticationError(
            'The MCP server rejected these credentials',
          ),
        ),
    });

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'revoked-personal-token',
        }),
      ),
    ).rejects.toThrow(McpAuthenticationError);
    expect(userConfigRepository.saveVerified).not.toHaveBeenCalled();
    expect(existing.configValues).toEqual({
      personalToken: 'encrypted:working-personal-token',
    });
    expect(mcpClientService.invalidateConnections).not.toHaveBeenCalled();
  });

  it('does not report success or invalidate working sessions when another save wins during verification', async () => {
    integrationRepository.findById.mockResolvedValue(
      createMarketplaceIntegration([
        {
          key: 'personalToken',
          label: 'Token',
          type: 'secret',
          required: true,
        },
      ]),
    );
    userConfigRepository.saveVerified.mockResolvedValue(false);
    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'candidate-token',
        }),
      ),
    ).rejects.toThrow(McpConfigChangedError);
    expect(mcpClientService.invalidateConnections).not.toHaveBeenCalled();
  });

  it('does not turn a blank required token into a present encrypted value', async () => {
    integrationRepository.findById.mockResolvedValue(
      createMarketplaceIntegration([
        {
          key: 'personalToken',
          label: 'Token',
          type: 'secret',
          required: true,
        },
      ]),
    );
    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, { personalToken: '   ' }),
      ),
    ).rejects.toThrow(McpMissingRequiredConfigError);
    expect(userConfigRepository.saveVerified).not.toHaveBeenCalled();
    expect(mcpClientService.verifyUserConfig).not.toHaveBeenCalled();
  });

  it('should create a new user config and return masked result', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: 'my-personal-token',
        tenantId: 'my-tenant-123',
      }),
    );

    expect(result.hasConfig).toBe(true);
    expect(result.configValues).toEqual({
      personalToken: SECRET_MASK,
      tenantId: 'my-tenant-123',
    });
    expect(userConfigRepository.saveVerified).toHaveBeenCalled();
    expect(mcpClientService.invalidateConnections).toHaveBeenCalledWith(
      integration,
      userId,
    );
  });

  it('should wrap unexpected errors in UnexpectedMcpError', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);
    userConfigRepository.saveVerified.mockRejectedValue(
      new Error('Database connection failed'),
    );

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'my-personal-token',
        }),
      ),
    ).rejects.toThrow(UnexpectedMcpError);
  });

  it('should invalidate cached capabilities after saving user config', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const loader = jest.fn().mockResolvedValue({
      tools: [],
      resources: [],
      resourceTemplates: [],
      prompts: [],
    });
    await capabilityCache.getOrLoad(integrationId, userId, loader);

    await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: 'my-personal-token',
      }),
    );

    await capabilityCache.getOrLoad(integrationId, userId, loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('should keep other users cached capabilities when one user saves config', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const otherUserId = '880e8400-e29b-41d4-a716-446655440002' as UUID;
    const loader = jest.fn().mockResolvedValue({
      tools: [],
      resources: [],
      resourceTemplates: [],
      prompts: [],
    });
    await capabilityCache.getOrLoad(integrationId, otherUserId, loader);

    await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: 'my-personal-token',
      }),
    );

    await capabilityCache.getOrLoad(integrationId, otherUserId, loader);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('should update existing user config and return masked result', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const existingConfig = new McpIntegrationUserConfig({
      integrationId,
      userId,
      configValues: { personalToken: 'encrypted:old-token' },
    });
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(
      existingConfig,
    );

    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: 'new-personal-token',
      }),
    );

    expect(result.hasConfig).toBe(true);
    expect(result.configValues).toEqual({
      personalToken: SECRET_MASK,
    });
  });

  it('should retain existing secret when mask sentinel is sent', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const existingConfig = new McpIntegrationUserConfig({
      integrationId,
      userId,
      configValues: {
        personalToken: 'encrypted:old-token',
        tenantId: 'old-tenant',
      },
    });
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(
      existingConfig,
    );

    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: SECRET_MASK,
        tenantId: 'new-tenant',
      }),
    );

    expect(result.hasConfig).toBe(true);
    expect(result.configValues).toEqual({
      personalToken: SECRET_MASK,
      tenantId: 'new-tenant',
    });

    // The saved config should retain the encrypted old token
    const savedConfig = userConfigRepository.saveVerified.mock.calls[0][0];
    expect(savedConfig.configValues.personalToken).toBe('encrypted:old-token');
    expect(savedConfig.configValues.tenantId).toBe('new-tenant');
  });

  it('should retain existing values for fields missing from the update', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const existingConfig = new McpIntegrationUserConfig({
      integrationId,
      userId,
      configValues: {
        personalToken: 'encrypted:existing-token',
        tenantId: 'existing-tenant',
      },
    });
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(
      existingConfig,
    );

    // Only update personalToken, omit tenantId entirely
    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: 'brand-new-token',
      }),
    );

    expect(result.hasConfig).toBe(true);
    // tenantId should be retained from existing config
    expect(result.configValues.tenantId).toBe('existing-tenant');

    const savedConfig = userConfigRepository.saveVerified.mock.calls[0][0];
    expect(savedConfig.configValues.tenantId).toBe('existing-tenant');
    expect(savedConfig.configValues.personalToken).toBe(
      'encrypted:brand-new-token',
    );
  });

  it('should throw when integration is not found', async () => {
    integrationRepository.findById.mockResolvedValue(null);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'token',
        }),
      ),
    ).rejects.toThrow(McpIntegrationNotFoundError);
  });

  it('rejects integrations without schema-defined configuration', async () => {
    const predefinedIntegration = new PredefinedMcpIntegration({
      id: integrationId,
      orgId,
      name: 'Predefined Integration',
      serverUrl: 'https://predefined.example.com/mcp',
      slug: PredefinedMcpIntegrationSlug.TEST,
      auth: new NoAuthMcpIntegrationAuth({}),
    });
    integrationRepository.findById.mockResolvedValue(predefinedIntegration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'token',
        }),
      ),
    ).rejects.toThrow(McpIntegrationNotConfigurableError);
  });

  it('should throw when integration has no user fields', async () => {
    const integration = createMarketplaceIntegration([]);
    integrationRepository.findById.mockResolvedValue(integration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'token',
        }),
      ),
    ).rejects.toThrow(McpNoUserFieldsError);
  });

  it('should throw McpIntegrationAccessDeniedError when integration belongs to a different org', async () => {
    const differentOrgId = '990e8400-e29b-41d4-a716-446655440099' as UUID;
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    // Override orgId on the integration to simulate cross-tenant access
    Object.defineProperty(integration, 'orgId', { value: differentOrgId });
    integrationRepository.findById.mockResolvedValue(integration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'my-token',
        }),
      ),
    ).rejects.toThrow(McpIntegrationAccessDeniedError);
  });

  it('should not encrypt non-secret field values', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        tenantId: 'my-tenant-123',
      }),
    );

    expect(result.configValues).toEqual({ tenantId: 'my-tenant-123' });
    expect(credentialEncryption.encrypt).not.toHaveBeenCalled();
  });

  it('should throw UnauthorizedException when orgId is null', async () => {
    contextService.get.mockImplementation((key?: string | symbol) => {
      if (key === 'userId') return userId;
      if (key === 'orgId') return undefined;
      return undefined;
    });

    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'my-token',
        }),
      ),
    ).rejects.toThrow('User not authenticated');
  });

  it('should throw McpMissingRequiredConfigError when required user fields are empty', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: true,
      },
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: true,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: '',
          tenantId: '',
        }),
      ),
    ).rejects.toThrow(McpMissingRequiredConfigError);
  });

  it('should not store SECRET_MASK as a real value when no existing config exists', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
      {
        key: 'tenantId',
        type: 'text' as const,
        label: 'Tenant ID',
        headerName: 'X-Tenant-Id',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);
    userConfigRepository.findByIntegrationAndUser.mockResolvedValue(null);

    const result = await useCase.execute(
      new SetUserMcpConfigCommand(integrationId, {
        personalToken: SECRET_MASK,
        tenantId: 'my-tenant-123',
      }),
    );

    expect(result.hasConfig).toBe(true);
    // personalToken should be absent — SECRET_MASK without existing value is skipped
    const savedConfig = userConfigRepository.saveVerified.mock.calls[0][0];
    expect(savedConfig.configValues).not.toHaveProperty('personalToken');
    expect(savedConfig.configValues.tenantId).toBe('my-tenant-123');
  });

  it('should reject config keys that are not defined in userFields', async () => {
    const integration = createMarketplaceIntegration([
      {
        key: 'personalToken',
        type: 'secret' as const,
        label: 'Personal Access Token',
        headerName: 'Authorization',
        prefix: 'Bearer ',
        required: false,
      },
    ]);
    integrationRepository.findById.mockResolvedValue(integration);

    await expect(
      useCase.execute(
        new SetUserMcpConfigCommand(integrationId, {
          personalToken: 'my-token',
          unknownField: 'some-value',
          anotherBadKey: 'evil-data',
        }),
      ),
    ).rejects.toThrow(McpInvalidConfigKeysError);
  });
});
