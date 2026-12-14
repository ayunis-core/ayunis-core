import { randomUUID } from 'crypto';
import { McpIntegrationMapper } from './mcp-integration.mapper';
import { CustomMcpIntegration } from 'src/domain/mcp/domain/integrations/custom-mcp-integration.entity';
import { aCustomMcpIntegration } from 'src/domain/mcp/testing/mcp-integration.fixtures';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain/integrations/predefined-mcp-integration.entity';
import { MarketplaceMcpIntegration } from 'src/domain/mcp/domain/integrations/marketplace-mcp-integration.entity';
import { McpIntegrationKind } from 'src/domain/mcp/domain/value-objects/mcp-integration-kind.enum';
import { PredefinedMcpIntegrationSlug } from 'src/domain/mcp/domain/value-objects/predefined-mcp-integration-slug.enum';
import type { IntegrationConfigSchema } from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import { NoAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/no-auth-mcp-integration-auth.entity';
import { BearerMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/bearer-mcp-integration-auth.entity';
import { CustomHeaderMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/custom-header-mcp-integration-auth.entity';
import { OAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/oauth-mcp-integration-auth.entity';
import { McpIntegrationFactory } from 'src/domain/mcp/application/services/mcp-integration.factory';
import { McpIntegrationAuthFactory } from 'src/domain/mcp/application/services/mcp-integration-auth.factory';
import { BearerMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/bearer-mcp-integration-auth.record';
import { CustomHeaderMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/custom-header-mcp-integration-auth.record';
import { CustomMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/custom-mcp-integration.record';
import { MarketplaceMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/marketplace-mcp-integration.record';
import { NoAuthMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/no-auth-mcp-integration-auth.record';
import { OAuthMcpIntegrationAuthRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/oauth-mcp-integration-auth.record';
import { PredefinedMcpIntegrationRecord } from 'src/domain/mcp/infrastructure/persistence/postgres/schema/predefined-mcp-integration.record';

describe('McpIntegrationMapper', () => {
  let mapper: McpIntegrationMapper;
  let integrationFactory: McpIntegrationFactory;
  let authFactory: McpIntegrationAuthFactory;

  beforeEach(() => {
    integrationFactory = new McpIntegrationFactory();
    authFactory = new McpIntegrationAuthFactory();
    mapper = new McpIntegrationMapper(integrationFactory, authFactory);
  });

  const baseParams = {
    orgId: randomUUID(),
    name: 'Test Integration',
    serverUrl: 'https://example.com/mcp',
    enabled: true,
    createdAt: new Date('2025-01-01T00:00:00.000Z'),
    updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    connectionStatus: 'pending',
  } as const;

  describe('toRecord', () => {
    it('maps custom integration with no auth', () => {
      const auth = new NoAuthMcpIntegrationAuth();
      const integration = aCustomMcpIntegration({
        ...baseParams,
        auth,
      });

      const record = mapper.toRecord(integration);

      expect(record).toBeInstanceOf(CustomMcpIntegrationRecord);
      expect(record.orgId).toBe(baseParams.orgId);
      expect(record.auth).toBeInstanceOf(NoAuthMcpIntegrationAuthRecord);
      const authRecord = record.auth;
      expect(authRecord.integration).toBe(record);
      expect(authRecord.integrationId).toBeUndefined();
    });

    it('maps schema-configured custom integration values', () => {
      const configSchema: IntegrationConfigSchema = {
        authType: 'CUSTOM',
        orgFields: [
          {
            key: 'tenantId',
            label: 'Tenant ID',
            type: 'text',
            headerName: 'X-Tenant-ID',
            required: true,
          },
        ],
        userFields: [],
      };
      const integration = aCustomMcpIntegration({
        ...baseParams,
        auth: new NoAuthMcpIntegrationAuth(),
        configSchema,
        orgConfigValues: { tenantId: 'council-42' },
      });

      const record = mapper.toRecord(integration);

      expect(record.configSchema).toEqual(configSchema);
      expect(record.orgConfigValues).toEqual({ tenantId: 'council-42' });
    });

    it('maps predefined integration with bearer auth and slug', () => {
      const auth = new BearerMcpIntegrationAuth({
        authToken: 'encrypted-token',
      });
      const integration = new PredefinedMcpIntegration({
        ...baseParams,
        auth,
        slug: PredefinedMcpIntegrationSlug.TEST,
      });

      const record = mapper.toRecord(integration);

      expect(record).toBeInstanceOf(PredefinedMcpIntegrationRecord);
      const predefinedRecord = record as PredefinedMcpIntegrationRecord;
      expect(predefinedRecord).toBeInstanceOf(PredefinedMcpIntegrationRecord);
      expect(predefinedRecord.predefinedSlug).toBe(
        PredefinedMcpIntegrationSlug.TEST,
      );
      expect(record.auth).toBeInstanceOf(BearerMcpIntegrationAuthRecord);
      expect((record.auth as BearerMcpIntegrationAuthRecord).authToken).toBe(
        'encrypted-token',
      );
    });

    it('maps custom integration with custom header auth', () => {
      const auth = new CustomHeaderMcpIntegrationAuth({
        secret: 'encrypted-secret',
        headerName: 'X-API-Key',
      });
      const integration = aCustomMcpIntegration({
        ...baseParams,
        auth,
      });

      const record = mapper.toRecord(integration);

      expect(record.auth).toBeInstanceOf(CustomHeaderMcpIntegrationAuthRecord);
      expect(
        (record.auth as CustomHeaderMcpIntegrationAuthRecord).headerName,
      ).toBe('X-API-Key');
    });

    it('maps custom integration with oauth auth', () => {
      const expiresAt = new Date('2025-01-02T00:00:00.000Z');
      const auth = new OAuthMcpIntegrationAuth({
        clientId: 'client',
        clientSecret: 'secret',
        accessToken: 'access',
        tokenExpiresAt: expiresAt,
      });
      const integration = aCustomMcpIntegration({
        ...baseParams,
        auth,
      });

      const record = mapper.toRecord(integration);

      expect(record.auth).toBeInstanceOf(OAuthMcpIntegrationAuthRecord);
      expect((record.auth as OAuthMcpIntegrationAuthRecord).clientId).toBe(
        'client',
      );
      expect(
        (record.auth as OAuthMcpIntegrationAuthRecord).tokenExpiresAt,
      ).toBe(expiresAt);
    });
  });

  describe('toDomain', () => {
    it('maps custom integration with no auth', () => {
      const record = new CustomMcpIntegrationRecord();
      record.id = randomUUID();
      record.orgId = baseParams.orgId;
      record.name = baseParams.name;
      record.serverUrl = baseParams.serverUrl;
      record.enabled = baseParams.enabled;
      record.connectionStatus = baseParams.connectionStatus;
      record.createdAt = baseParams.createdAt;
      record.updatedAt = baseParams.updatedAt;
      record.configSchema = {
        authType: 'CUSTOM',
        orgFields: [],
        userFields: [],
      };
      record.orgConfigValues = {};

      const authRecord = new NoAuthMcpIntegrationAuthRecord();
      authRecord.id = randomUUID();
      authRecord.integrationId = record.id;
      authRecord.createdAt = baseParams.createdAt;
      authRecord.updatedAt = baseParams.updatedAt;
      authRecord.integration = record;
      record.auth = authRecord;

      const domain = mapper.toDomain(record);

      expect(domain).toBeInstanceOf(CustomMcpIntegration);
      expect(domain.kind).toBe(McpIntegrationKind.CUSTOM);
      expect(domain.auth).toBeInstanceOf(NoAuthMcpIntegrationAuth);
    });

    it('maps predefined integration with bearer auth', () => {
      const record = new PredefinedMcpIntegrationRecord();
      record.id = randomUUID();
      record.orgId = baseParams.orgId;
      record.name = baseParams.name;
      record.serverUrl = baseParams.serverUrl;
      record.predefinedSlug = PredefinedMcpIntegrationSlug.LOCABOO;
      record.enabled = baseParams.enabled;
      record.createdAt = baseParams.createdAt;
      record.updatedAt = baseParams.updatedAt;
      record.connectionStatus = 'connected';

      const authRecord = new BearerMcpIntegrationAuthRecord();
      authRecord.id = randomUUID();
      authRecord.integrationId = record.id;
      authRecord.authToken = 'encrypted';
      authRecord.integration = record;
      authRecord.createdAt = baseParams.createdAt;
      authRecord.updatedAt = baseParams.updatedAt;
      record.auth = authRecord;

      const domain = mapper.toDomain(record);

      expect(domain).toBeInstanceOf(PredefinedMcpIntegration);
      expect(domain.kind).toBe(McpIntegrationKind.PREDEFINED);
      expect(domain.auth).toBeInstanceOf(BearerMcpIntegrationAuth);
      expect((domain.auth as BearerMcpIntegrationAuth).authToken).toBe(
        'encrypted',
      );
    });

    it('rejects custom integration records without a config schema', () => {
      const record = new CustomMcpIntegrationRecord();
      record.id = randomUUID();
      record.orgId = baseParams.orgId;
      record.name = baseParams.name;
      record.serverUrl = baseParams.serverUrl;
      record.enabled = baseParams.enabled;
      record.createdAt = baseParams.createdAt;
      record.updatedAt = baseParams.updatedAt;

      const authRecord = new NoAuthMcpIntegrationAuthRecord();
      authRecord.id = randomUUID();
      authRecord.integrationId = record.id;
      authRecord.integration = record;
      authRecord.createdAt = baseParams.createdAt;
      authRecord.updatedAt = baseParams.updatedAt;
      record.auth = authRecord;

      expect(() => mapper.toDomain(record)).toThrow(
        'Custom integration record requires config schema',
      );
    });
  });

  it('round-trips an integration through record mapping', () => {
    const auth = new CustomHeaderMcpIntegrationAuth({
      secret: 'encrypted-secret',
      headerName: 'X-API-Key',
    });
    const original = aCustomMcpIntegration({
      ...baseParams,
      auth,
    });

    const record = mapper.toRecord(original);
    const reconstructed = mapper.toDomain(record);

    expect(reconstructed.kind).toBe(McpIntegrationKind.CUSTOM);
    expect(
      (reconstructed.auth as CustomHeaderMcpIntegrationAuth).headerName,
    ).toBe('X-API-Key');
  });

  it('round-trips admin instructions through record mapping', () => {
    const original = aCustomMcpIntegration({
      ...baseParams,
      instructions: 'Search by surname before using the address.',
    });

    const reconstructed = mapper.toDomain(mapper.toRecord(original));

    expect(reconstructed.instructions).toBe(
      'Search by surname before using the address.',
    );
  });

  it('writes null for cleared instructions so the stored text is removed', () => {
    const integration = aCustomMcpIntegration({
      ...baseParams,
      instructions: 'Search by surname before using the address.',
    });
    integration.updateInstructions(null);

    expect(mapper.toRecord(integration).instructions).toBeNull();
  });

  const oparlConfigSchema: IntegrationConfigSchema = {
    authType: 'NO_AUTH',
    orgFields: [
      {
        key: 'oparlEndpointUrl',
        type: 'url',
        label: 'OParl Endpoint URL',
        headerName: 'X-Oparl-Endpoint-Url',
        required: true,
        help: 'Your municipality OParl system endpoint URL',
      },
    ],
    userFields: [],
  };

  describe('toRecord — marketplace', () => {
    it('maps marketplace integration with config schema and org config values', () => {
      const auth = new NoAuthMcpIntegrationAuth();
      const integration = new MarketplaceMcpIntegration({
        ...baseParams,
        auth,
        marketplaceIdentifier: 'oparl-mcp',
        configSchema: oparlConfigSchema,
        orgConfigValues: {
          oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
        },
      });

      const record = mapper.toRecord(integration);

      expect(record).toBeInstanceOf(MarketplaceMcpIntegrationRecord);
      const marketplaceRecord = record as MarketplaceMcpIntegrationRecord;
      expect(marketplaceRecord.marketplaceIdentifier).toBe('oparl-mcp');
      expect(marketplaceRecord.configSchema).toEqual(oparlConfigSchema);
      expect(marketplaceRecord.orgConfigValues).toEqual({
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      });
      expect(record.auth).toBeInstanceOf(NoAuthMcpIntegrationAuthRecord);
    });
  });

  describe('toDomain — marketplace', () => {
    it('maps marketplace integration record to domain entity', () => {
      const record = new MarketplaceMcpIntegrationRecord();
      record.id = randomUUID();
      record.orgId = baseParams.orgId;
      record.name = 'OParl Integration';
      record.serverUrl = 'https://mcp.ayunis.de/oparl';
      record.marketplaceIdentifier = 'oparl-mcp';
      record.configSchema = oparlConfigSchema;
      record.orgConfigValues = {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      };
      record.enabled = true;
      record.connectionStatus = 'connected';
      record.createdAt = baseParams.createdAt;
      record.updatedAt = baseParams.updatedAt;

      const authRecord = new NoAuthMcpIntegrationAuthRecord();
      authRecord.id = randomUUID();
      authRecord.integrationId = record.id;
      authRecord.createdAt = baseParams.createdAt;
      authRecord.updatedAt = baseParams.updatedAt;
      authRecord.integration = record;
      record.auth = authRecord;

      const domain = mapper.toDomain(record);

      expect(domain).toBeInstanceOf(MarketplaceMcpIntegration);
      expect(domain.kind).toBe(McpIntegrationKind.MARKETPLACE);
      const marketplace = domain as MarketplaceMcpIntegration;
      expect(marketplace.marketplaceIdentifier).toBe('oparl-mcp');
      expect(marketplace.configSchema).toEqual(oparlConfigSchema);
      expect(marketplace.orgConfigValues).toEqual({
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      });
      expect(domain.auth).toBeInstanceOf(NoAuthMcpIntegrationAuth);
    });
  });

  it('round-trips the customer-provided server URL of a marketplace integration', () => {
    const original = new MarketplaceMcpIntegration({
      ...baseParams,
      serverUrl: 'https://projekte.stadt.de/mcp',
      auth: new NoAuthMcpIntegrationAuth(),
      marketplaceIdentifier: 'openproject',
      configSchema: oparlConfigSchema,
      orgConfigValues: {},
      customerProvidesServerUrl: true,
      serverUrlHint: 'Your OpenProject MCP address',
    });

    const record = mapper.toRecord(original) as MarketplaceMcpIntegrationRecord;
    const restored = mapper.toDomain(record) as MarketplaceMcpIntegration;

    expect(record.serverUrl).toBe('https://projekte.stadt.de/mcp');
    expect(record.customerProvidesServerUrl).toBe(true);
    expect(record.serverUrlHint).toBe('Your OpenProject MCP address');
    expect(restored.serverUrl).toBe('https://projekte.stadt.de/mcp');
    expect(restored.customerProvidesServerUrl).toBe(true);
    expect(restored.serverUrlHint).toBe('Your OpenProject MCP address');
  });

  it('round-trips a marketplace integration through record mapping', () => {
    const auth = new NoAuthMcpIntegrationAuth();
    const original = new MarketplaceMcpIntegration({
      ...baseParams,
      auth,
      marketplaceIdentifier: 'oparl-mcp',
      configSchema: oparlConfigSchema,
      orgConfigValues: {
        oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
      },
    });

    const record = mapper.toRecord(original);
    const reconstructed = mapper.toDomain(record);

    expect(reconstructed.kind).toBe(McpIntegrationKind.MARKETPLACE);
    const marketplace = reconstructed as MarketplaceMcpIntegration;
    expect(marketplace.marketplaceIdentifier).toBe('oparl-mcp');
    expect(marketplace.configSchema).toEqual(oparlConfigSchema);
    expect(marketplace.orgConfigValues).toEqual({
      oparlEndpointUrl: 'https://rim.ekom21.de/oparl/v1',
    });
  });

  it('round-trips marketplace integration logoUrl through record mapping', () => {
    const auth = new NoAuthMcpIntegrationAuth();
    const original = new MarketplaceMcpIntegration({
      ...baseParams,
      auth,
      marketplaceIdentifier: 'logo-mcp',
      configSchema: oparlConfigSchema,
      orgConfigValues: {},
      logoUrl: 'https://marketplace.ayunis.de/logos/oparl.png',
    });

    const record = mapper.toRecord(original);
    expect((record as MarketplaceMcpIntegrationRecord).logoUrl).toBe(
      'https://marketplace.ayunis.de/logos/oparl.png',
    );

    const reconstructed = mapper.toDomain(record);
    const marketplace = reconstructed as MarketplaceMcpIntegration;
    expect(marketplace.logoUrl).toBe(
      'https://marketplace.ayunis.de/logos/oparl.png',
    );
  });
});
