import type { UUID } from 'crypto';
import { SchemaConfiguredMcpIntegration } from './schema-configured-mcp-integration.entity';
import type { McpIntegrationAuth } from 'src/domain/mcp/domain/auth/mcp-integration-auth.entity';
import { McpIntegrationKind } from 'src/domain/mcp/domain/value-objects/mcp-integration-kind.enum';
import type { IntegrationConfigSchema } from 'src/domain/mcp/domain/value-objects/integration-config-schema';

export class CustomMcpIntegration extends SchemaConfiguredMcpIntegration {
  constructor(params: {
    id?: UUID;
    orgId: UUID;
    name: string;
    serverUrl: string;
    configSchema: IntegrationConfigSchema;
    orgConfigValues: Record<string, string>;
    auth: McpIntegrationAuth;
    enabled?: boolean;
    createdAt?: Date;
    updatedAt?: Date;
    connectionStatus?: string;
    lastConnectionError?: string;
    lastConnectionCheck?: Date;
    returnsPii?: boolean;
    description?: string;
    instructions?: string | null;
  }) {
    super({
      id: params.id,
      orgId: params.orgId,
      name: params.name,
      serverUrl: params.serverUrl,
      enabled: params.enabled,
      createdAt: params.createdAt,
      updatedAt: params.updatedAt,
      connectionStatus: params.connectionStatus,
      lastConnectionError: params.lastConnectionError,
      lastConnectionCheck: params.lastConnectionCheck,
      returnsPii: params.returnsPii,
      description: params.description,
      instructions: params.instructions,
      auth: params.auth,
      configSchema: params.configSchema,
      orgConfigValues: params.orgConfigValues,
    });
  }

  get kind(): McpIntegrationKind {
    return McpIntegrationKind.CUSTOM;
  }

  protected assertServerUrlEditable(): void {
    // A custom integration belongs to the organization.
  }
}
