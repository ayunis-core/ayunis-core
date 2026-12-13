import type { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';

export class IsMcpOAuthClientConfiguredQuery {
  constructor(public readonly integration: SchemaConfiguredMcpIntegration) {}
}
