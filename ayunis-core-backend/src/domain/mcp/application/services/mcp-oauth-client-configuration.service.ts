import { Injectable } from '@nestjs/common';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import { oauthClientViolation } from 'src/domain/mcp/domain/oauth-client-violation';
import { McpOAuthClientRegistration } from 'src/domain/mcp/domain/mcp-oauth-client-registration.entity';
import { McpValidationFailedError } from 'src/domain/mcp/application/mcp.errors';
import { McpCredentialEncryptionPort } from 'src/domain/mcp/application/ports/mcp-credential-encryption.port';
import { McpOAuthClientRegistrationRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-client-registration.repository.port';
import { McpOAuthPendingSessionRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-pending-session.repository.port';
import { McpOAuthUserTokenRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-user-token.repository.port';
import { McpCapabilityCacheService } from './mcp-capability-cache.service';
import { McpClientService } from './mcp-client.service';

export interface McpOAuthStaticClientInput {
  clientId: string;
  clientSecret?: string;
}

@Injectable()
export class McpOAuthClientConfigurationService {
  constructor(
    private readonly encryption: McpCredentialEncryptionPort,
    private readonly registrations: McpOAuthClientRegistrationRepositoryPort,
    private readonly tokens: McpOAuthUserTokenRepositoryPort,
    private readonly pendingSessions: McpOAuthPendingSessionRepositoryPort,
    private readonly capabilityCache: McpCapabilityCacheService,
    private readonly mcpClientService: McpClientService,
  ) {}

  async initialize(
    integration: SchemaConfiguredMcpIntegration,
    client?: McpOAuthStaticClientInput,
  ): Promise<void> {
    this.validate(integration, client);
    // Only static registration passes the validation with a client.
    if (!client) return;

    const encryptedClientSecret = client.clientSecret?.trim()
      ? await this.encryption.encrypt(client.clientSecret.trim())
      : undefined;
    const existing = await this.registrations.findUnboundByIntegration(
      integration.id,
    );
    const replacement = await this.registrations.save(
      new McpOAuthClientRegistration({
        id: existing?.id,
        integrationId: integration.id,
        issuer: null,
        registrationMode: 'static',
        clientId: client.clientId.trim(),
        encryptedClientSecret,
        createdAt: existing?.createdAt,
      }),
    );
    await this.clearExistingAuthorization(integration, replacement.id);
  }

  validate(
    integration: SchemaConfiguredMcpIntegration,
    client?: McpOAuthStaticClientInput,
  ): void {
    const violation = oauthClientViolation(integration.configSchema, client);
    if (violation) {
      throw new McpValidationFailedError(
        integration.id,
        integration.name,
        violation,
        'oauthClient',
      );
    }
  }

  async resetAuthorization(
    integration: SchemaConfiguredMcpIntegration,
  ): Promise<void> {
    await this.mcpClientService.invalidateConnections(integration);
    await this.pendingSessions.deleteByIntegration(integration.id);
    await this.tokens.deleteByIntegration(integration.id);
    await this.registrations.deleteByIntegration(integration.id);
    this.capabilityCache.invalidate(integration.id);
  }

  isStaticClientConfigured(
    integration: SchemaConfiguredMcpIntegration,
  ): Promise<boolean> {
    if (integration.configSchema.oauth?.clientRegistration !== 'static') {
      return Promise.resolve(false);
    }
    return this.registrations.hasStaticRegistration(integration.id);
  }

  private async clearExistingAuthorization(
    integration: SchemaConfiguredMcpIntegration,
    replacementId: McpOAuthClientRegistration['id'],
  ): Promise<void> {
    await this.mcpClientService.invalidateConnections(integration);
    await this.pendingSessions.deleteByIntegration(integration.id);
    await this.tokens.deleteByIntegration(integration.id);
    await this.registrations.deleteByIntegrationExcept(
      integration.id,
      replacementId,
    );
    this.capabilityCache.invalidate(integration.id);
  }
}
