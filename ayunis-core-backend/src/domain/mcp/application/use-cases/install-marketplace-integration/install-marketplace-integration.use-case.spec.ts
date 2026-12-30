import { InstallMarketplaceIntegrationUseCase } from './install-marketplace-integration.use-case';
import { InstallMarketplaceIntegrationCommand } from './install-marketplace-integration.command';
import type { GetMarketplaceIntegrationUseCase } from 'src/domain/marketplace/application/use-cases/get-marketplace-integration/get-marketplace-integration.use-case';
import type { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import type { McpCredentialEncryptionPort } from 'src/domain/mcp/application/ports/mcp-credential-encryption.port';
import { McpConfigService } from 'src/domain/mcp/application/services/mcp-config.service';
import { McpIntegrationFactory } from 'src/domain/mcp/domain/mcp-integration.factory';
import { McpIntegrationAuthFactory } from 'src/domain/mcp/domain/auth/mcp-integration-auth.factory';
import type { ValidateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/validate-mcp-integration/validate-mcp-integration.use-case';
import { ConnectionValidationService } from 'src/domain/mcp/application/services/connection-validation.service';
import type { ContextService } from 'src/common/context/services/context.service';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { MarketplaceIntegrationInstalledEvent } from 'src/domain/mcp/application/events/marketplace-integration-installed.event';
import { MarketplaceMcpIntegration } from 'src/domain/mcp/domain/integrations/marketplace-mcp-integration.entity';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { McpIntegrationKind } from 'src/domain/mcp/domain/value-objects/mcp-integration-kind.enum';
import {
  DuplicateMarketplaceMcpIntegrationError,
  InvalidServerUrlError,
} from 'src/domain/mcp/application/mcp.errors';
import {
  McpMissingRequiredConfigError,
  McpValidationFailedError,
} from 'src/domain/mcp/domain/mcp.errors';
import {
  MarketplaceIntegrationNotFoundError,
  MarketplaceUnavailableError,
} from 'src/domain/marketplace/application/marketplace.errors';
import type { IntegrationResponseDto } from 'src/common/clients/marketplace/generated/ayunisMarketplaceAPI.schemas';
import type { UUID } from 'crypto';

describe('InstallMarketplaceIntegrationUseCase', () => {
  let useCase: InstallMarketplaceIntegrationUseCase;
  let getMarketplaceIntegrationUseCase: jest.Mocked<GetMarketplaceIntegrationUseCase>;
  let repository: jest.Mocked<McpIntegrationsRepositoryPort>;
  let credentialEncryption: jest.Mocked<McpCredentialEncryptionPort>;
  let configService: McpConfigService;
  let factory: McpIntegrationFactory;
  let authFactory: McpIntegrationAuthFactory;
  let validateUseCase: jest.Mocked<ValidateMcpIntegrationUseCase>;
  let connectionValidationService: ConnectionValidationService;
  let contextService: jest.Mocked<ContextService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;
  let oauthClientConfiguration: {
    validate: jest.Mock;
    initialize: jest.Mock;
  };

  const orgId = '660e8400-e29b-41d4-a716-446655440001' as UUID;
  const userId = '550e8400-e29b-41d4-a716-446655440000' as UUID;

  const oparlMarketplaceResponse: IntegrationResponseDto = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    identifier: 'oparl-council-data',
    kind: 'MCP',
    linkPath: null,
    name: 'OParl Council Data',
    shortDescription: 'Access municipal council data',
    description: 'Access municipal council data via OParl',
    iconName: 'database',
    logoUrl: 'https://marketplace.ayunis.de/logos/oparl.png',
    integrationCategoryId: null,
    serverUrl: 'https://mcp.ayunis.de/oparl',
    customerProvidesServerUrl: false,
    serverUrlHint: null,
    benefits: [],
    featured: false,
    preInstalled: false,
    legalTextUrl: null,
    legalTextVersion: null,
    configSchema: {
      authType: 'NO_AUTH',
      orgFields: [
        {
          key: 'oparlEndpointUrl',
          type: 'url' as const,
          label: 'OParl Endpoint URL',
          headerName: 'X-Oparl-Endpoint-Url',
          required: true,
          help: "Your municipality's OParl endpoint",
        },
      ],
      userFields: [],
    },
    published: true,
    createdAt: '2026-01-15T10:00:00.000Z',
    updatedAt: '2026-02-10T14:30:00.000Z',
  };

  const bearerWithFixedValueResponse: IntegrationResponseDto = {
    ...oparlMarketplaceResponse,
    identifier: 'fixed-auth-integration',
    name: 'Fixed Auth Integration',
    serverUrl: 'https://mcp.ayunis.de/fixed',
    configSchema: {
      authType: 'BEARER_TOKEN',
      orgFields: [
        {
          key: 'authToken',
          type: 'secret' as const,
          label: 'API Token',
          headerName: 'Authorization',
          prefix: 'Bearer ',
          required: true,
          value: 'sk-fixed-token-we-control',
        },
      ],
      userFields: [],
    },
  };

  const oauthIntegrationResponse: IntegrationResponseDto = {
    ...oparlMarketplaceResponse,
    identifier: 'oauth-integration',
    name: 'OAuth Integration',
    configSchema: {
      authType: 'OAUTH',
      orgFields: [],
      userFields: [],
      oauth: { clientRegistration: 'automatic' },
    },
  };

  beforeEach(() => {
    getMarketplaceIntegrationUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<GetMarketplaceIntegrationUseCase>;

    repository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByIds: jest.fn(),
      findAll: jest.fn(),
      findByOrgIdAndSlug: jest.fn(),
      findByOrgIdAndMarketplaceIdentifier: jest.fn(),
      delete: jest.fn(),
    } as jest.Mocked<McpIntegrationsRepositoryPort>;

    credentialEncryption = {
      encrypt: jest.fn(),
      decrypt: jest.fn(),
    };

    factory = new McpIntegrationFactory();
    authFactory = new McpIntegrationAuthFactory();

    validateUseCase = {
      execute: jest.fn(),
    } as unknown as jest.Mocked<ValidateMcpIntegrationUseCase>;

    contextService = {
      get: jest.fn(),
    } as unknown as jest.Mocked<ContextService>;

    contextService.get.mockImplementation((key) => {
      if (key === 'userId') return userId;
      if (key === 'orgId') return orgId;
      return undefined;
    });

    eventEmitter = {
      emitAsync: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<EventEmitter2>;

    repository.save.mockImplementation(async (integration) => integration);
    credentialEncryption.encrypt.mockImplementation(
      async (plaintext) => `encrypted:${plaintext}`,
    );
    validateUseCase.execute.mockResolvedValue({
      isValid: true,
      toolCount: 3,
      resourceCount: 0,
      promptCount: 0,
    });

    configService = new McpConfigService(credentialEncryption);
    connectionValidationService = new ConnectionValidationService(
      validateUseCase,
      repository,
    );

    oauthClientConfiguration = {
      validate: jest.fn(),
      initialize: jest.fn(),
    };

    useCase = new InstallMarketplaceIntegrationUseCase(
      getMarketplaceIntegrationUseCase,
      repository,
      configService,
      factory,
      authFactory,
      connectionValidationService,
      contextService,
      eventEmitter,
      oauthClientConfiguration as never,
      { notify: jest.fn() } as never,
    );
  });

  it('should install an integration with org config values', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result).toBeInstanceOf(MarketplaceMcpIntegration);
    expect(result.marketplaceIdentifier).toBe('oparl-council-data');
    expect(result.name).toBe('OParl Council Data');
    expect(result.serverUrl).toBe('https://mcp.ayunis.de/oparl');
    expect(result.orgConfigValues).toEqual({
      oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
    });
    expect(result.kind).toBe(McpIntegrationKind.MARKETPLACE);
    expect(repository.save).toHaveBeenCalledTimes(2); // initial save + after validation
  });

  it('should merge fixed values from config schema', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      bearerWithFixedValueResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('fixed-auth-integration', {}),
    );

    expect(result.orgConfigValues).toEqual({
      authToken: 'encrypted:sk-fixed-token-we-control',
    });
    expect(credentialEncryption.encrypt).toHaveBeenCalledWith(
      'sk-fixed-token-we-control',
    );
  });

  it('should encrypt secret-type field values', async () => {
    const integrationWithSecret: IntegrationResponseDto = {
      ...oparlMarketplaceResponse,
      identifier: 'secret-integration',
      configSchema: {
        authType: 'BEARER_TOKEN',
        orgFields: [
          {
            key: 'apiToken',
            type: 'secret' as const,
            label: 'API Token',
            headerName: 'Authorization',
            prefix: 'Bearer ',
            required: true,
          },
        ],
        userFields: [],
      },
    };
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      integrationWithSecret,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('secret-integration', {
        apiToken: 'my-secret-token',
      }),
    );

    expect(result.orgConfigValues).toEqual({
      apiToken: 'encrypted:my-secret-token',
    });
  });

  it('should not encrypt non-secret field values', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result.orgConfigValues).toEqual({
      oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
    });
    expect(credentialEncryption.encrypt).not.toHaveBeenCalled();
  });

  it('installs OAuth integrations pending per-user authorization', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oauthIntegrationResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oauth-integration', {}),
    );

    expect(result.configSchema.oauth).toEqual({
      clientRegistration: 'automatic',
      scopes: [],
    });
    expect(validateUseCase.execute).not.toHaveBeenCalled();
  });

  it('leaves an integration with required user fields untested, like one waiting for OAuth', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue({
      ...oparlMarketplaceResponse,
      configSchema: {
        authType: 'BEARER_TOKEN',
        orgFields: [],
        userFields: [
          {
            key: 'personalToken',
            type: 'secret' as const,
            label: 'Personal token',
            headerName: 'Authorization',
            prefix: 'Bearer ',
            required: true,
          },
        ],
      },
    });

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {}),
    );

    expect(validateUseCase.execute).not.toHaveBeenCalled();
    expect(result.connectionStatus).toBe('pending');
    expect(result.lastConnectionCheck).toBeUndefined();
  });

  it('removes an OAuth integration when client initialization fails', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue({
      ...oauthIntegrationResponse,
      configSchema: {
        ...oauthIntegrationResponse.configSchema,
        oauth: { clientRegistration: 'static' },
      },
    });
    oauthClientConfiguration.initialize.mockRejectedValue(
      new Error('encryption failed'),
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand(
          'oauth-integration',
          {},
          false,
          { clientId: 'static-client' },
        ),
      ),
    ).rejects.toThrow();

    const saved = repository.save.mock.calls[0][0];
    expect(repository.delete).toHaveBeenCalledWith(saved.id);
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  describe('customer-provided server URL', () => {
    const openProjectResponse: IntegrationResponseDto = {
      ...oparlMarketplaceResponse,
      identifier: 'openproject',
      name: 'OpenProject',
      serverUrl: null,
      customerProvidesServerUrl: true,
      serverUrlHint: 'Your OpenProject MCP address',
      configSchema: { authType: 'NO_AUTH', orgFields: [], userFields: [] },
    };

    function install(serverUrl?: string) {
      return useCase.execute(
        new InstallMarketplaceIntegrationCommand(
          'openproject',
          {},
          undefined,
          undefined,
          serverUrl,
        ),
      );
    }

    beforeEach(() => {
      getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
        openProjectResponse,
      );
    });

    it('connects to the URL entered by the customer', async () => {
      const result = await install('  https://projekte.stadt.de/mcp  ');

      expect(result.serverUrl).toBe('https://projekte.stadt.de/mcp');
      expect(result.customerProvidesServerUrl).toBe(true);
      expect(result.serverUrlHint).toBe('Your OpenProject MCP address');
      expect(validateUseCase.execute).toHaveBeenCalled();
    });

    it('requires the customer to enter a URL', async () => {
      await expect(install()).rejects.toThrow(McpMissingRequiredConfigError);
      await expect(install('   ')).rejects.toThrow(
        McpMissingRequiredConfigError,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('rejects URLs that are not http or https', async () => {
      await expect(install('file:///etc/mcp')).rejects.toThrow(
        InvalidServerUrlError,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('rejects a URL for an entry whose URL is fixed by the marketplace', async () => {
      getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
        oparlMarketplaceResponse,
      );

      await expect(
        useCase.execute(
          new InstallMarketplaceIntegrationCommand(
            'oparl-council-data',
            { oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1' },
            undefined,
            undefined,
            'https://evil.example.com/mcp',
          ),
        ),
      ).rejects.toThrow(McpValidationFailedError);
      expect(repository.save).not.toHaveBeenCalled();
    });
  });

  it('keeps the marketplace URL and no customer flag for fixed entries', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result.serverUrl).toBe('https://mcp.ayunis.de/oparl');
    expect(result.customerProvidesServerUrl).toBe(false);
    expect(result.serverUrlHint).toBeNull();
  });

  it('should throw when required org fields are missing', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand('oparl-council-data', {}),
      ),
    ).rejects.toThrow(McpMissingRequiredConfigError);
  });

  it('should throw DuplicateMarketplaceMcpIntegrationError when integration is already installed', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const existingIntegration = new MarketplaceMcpIntegration({
      id: '880e8400-e29b-41d4-a716-446655440000',
      orgId,
      name: 'OParl Council Data',
      serverUrl: 'https://mcp.ayunis.de/oparl',
      auth: new NoAuthMcpIntegrationAuth({}),
      marketplaceIdentifier: 'oparl-council-data',
      configSchema: {
        authType: 'NO_AUTH',
        orgFields: [],
        userFields: [],
      },
      orgConfigValues: {},
    });

    repository.findByOrgIdAndMarketplaceIdentifier.mockResolvedValue(
      existingIntegration,
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand('oparl-council-data', {
          oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
        }),
      ),
    ).rejects.toThrow(DuplicateMarketplaceMcpIntegrationError);
  });

  it('does not persist anything when the marketplace is unavailable', async () => {
    getMarketplaceIntegrationUseCase.execute.mockRejectedValue(
      new MarketplaceUnavailableError(),
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand('oparl-council-data', {}),
      ),
    ).rejects.toThrow(MarketplaceUnavailableError);

    expect(repository.save).not.toHaveBeenCalled();
    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });

  it('should propagate MarketplaceIntegrationNotFoundError when integration is not found', async () => {
    getMarketplaceIntegrationUseCase.execute.mockRejectedValue(
      new MarketplaceIntegrationNotFoundError('nonexistent'),
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand('nonexistent', {}),
      ),
    ).rejects.toThrow(MarketplaceIntegrationNotFoundError);
  });

  it('should validate connection after saving and update status', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );
    validateUseCase.execute.mockResolvedValue({
      isValid: false,
      errorMessage: 'Connection refused',
    });

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(validateUseCase.execute).toHaveBeenCalled();
    // Integration still returned even if validation fails
    expect(result).toBeInstanceOf(MarketplaceMcpIntegration);
  });

  it('should set returnsPii when provided', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand(
        'oparl-council-data',
        { oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1' },
        true,
      ),
    );

    expect(result.returnsPii).toBe(true);
  });

  it('should use NoAuth for the auth entity since auth is handled via config headers', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result.auth).toBeInstanceOf(NoAuthMcpIntegrationAuth);
  });

  it('should pass logoUrl from marketplace response to the created integration', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result.logoUrl).toBe(
      'https://marketplace.ayunis.de/logos/oparl.png',
    );
  });

  it('should set logoUrl to null when marketplace response has no logoUrl', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue({
      ...oparlMarketplaceResponse,
      logoUrl: null,
    });

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(result.logoUrl).toBeNull();
  });

  it('should fixed values take precedence over user-provided values', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      bearerWithFixedValueResponse,
    );

    const result = await useCase.execute(
      new InstallMarketplaceIntegrationCommand('fixed-auth-integration', {
        authToken: 'user-attempted-override',
      }),
    );

    // Fixed value from marketplace should win
    expect(result.orgConfigValues).toEqual({
      authToken: 'encrypted:sk-fixed-token-we-control',
    });
  });

  it('should emit MarketplaceIntegrationInstalledEvent with the canonical identifier on success', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );

    await useCase.execute(
      new InstallMarketplaceIntegrationCommand('oparl-council-data', {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      }),
    );

    expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
      MarketplaceIntegrationInstalledEvent.EVENT_NAME,
      expect.objectContaining({
        userId,
        orgId,
        identifier: 'oparl-council-data',
      }),
    );
  });

  it('should not emit an event when install fails (duplicate)', async () => {
    getMarketplaceIntegrationUseCase.execute.mockResolvedValue(
      oparlMarketplaceResponse,
    );
    repository.findByOrgIdAndMarketplaceIdentifier.mockResolvedValue(
      {} as never,
    );

    await expect(
      useCase.execute(
        new InstallMarketplaceIntegrationCommand('oparl-council-data', {
          oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
        }),
      ),
    ).rejects.toThrow(DuplicateMarketplaceMcpIntegrationError);

    expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
  });
});
