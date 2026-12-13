import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import type { UUID } from 'crypto';
import {
  auth,
  discoverOAuthProtectedResourceMetadata,
} from '@modelcontextprotocol/client';
import { ContextService } from 'src/common/context/services/context.service';
import { classifyTransportError } from 'src/common/errors/provider-transport-error.classifier';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import { McpOAuthProviderFactoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-provider-factory.port';
import { McpCapabilityCacheService } from './mcp-capability-cache.service';
import { ValidateIntegrationAccessService } from './validate-integration-access.service';
import { McpOAuthPendingSessionRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-pending-session.repository.port';
import { McpOAuthUserTokenRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-user-token.repository.port';
import { McpOAuthClientRegistrationRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-client-registration.repository.port';
import { McpCredentialEncryptionPort } from 'src/domain/mcp/application/ports/mcp-credential-encryption.port';
import { McpOAuthFetchPort } from 'src/domain/mcp/application/ports/mcp-oauth-fetch.port';
import {
  McpOAuthInvalidResponseError,
  McpOAuthMetadataMissingError,
  McpOAuthServerUnreachableError,
  McpOAuthStage,
} from 'src/domain/mcp/application/mcp-oauth.errors';
import {
  ObservedOAuthResponse,
  observeOAuthResponses,
} from 'src/domain/mcp/application/util/mcp-oauth-response-observer.helper';
import { McpClientService } from './mcp-client.service';

export interface CompleteMcpOAuthInput {
  state: string;
  code?: string;
  iss?: string;
  error?: string;
}

@Injectable()
export class McpOAuthAuthorizationService {
  private readonly logger = new Logger(McpOAuthAuthorizationService.name);

  constructor(
    private readonly access: ValidateIntegrationAccessService,
    private readonly context: ContextService,
    private readonly providerFactory: McpOAuthProviderFactoryPort,
    private readonly pendingSessions: McpOAuthPendingSessionRepositoryPort,
    private readonly tokens: McpOAuthUserTokenRepositoryPort,
    private readonly registrations: McpOAuthClientRegistrationRepositoryPort,
    private readonly encryption: McpCredentialEncryptionPort,
    private readonly capabilityCache: McpCapabilityCacheService,
    private readonly oauthFetch: McpOAuthFetchPort,
    private readonly mcpClientService: McpClientService,
  ) {}

  async authorize(integrationId: UUID): Promise<{ authorizationUrl: string }> {
    const integration = this.requireOAuthIntegration(
      await this.access.validate(integrationId),
    );
    await this.requireProtectedResourceMetadata(integration);
    const identity = this.requireIdentity();
    const provider = this.providerFactory.create({
      integration,
      ...identity,
      state: randomBytes(32).toString('base64url'),
    });
    const scope = integration.configSchema.oauth?.scopes?.join(' ');
    const result = await this.callUpstream(
      integration,
      'authorization',
      (fetchFn) =>
        auth(provider, {
          serverUrl: integration.serverUrl,
          scope: scope || undefined,
          fetchFn,
        }),
    );
    const authorizationUrl = provider.getAuthorizationUrl();
    if (result !== 'REDIRECT' || !authorizationUrl) {
      throw new BadRequestException('OAuth authorization could not be started');
    }
    return { authorizationUrl: authorizationUrl.toString() };
  }

  async complete(
    input: CompleteMcpOAuthInput,
  ): Promise<{ integrationId: UUID }> {
    const stateHash = createHash('sha256').update(input.state).digest('hex');
    const pending = await this.pendingSessions.consumeByStateHash(
      stateHash,
      new Date(),
    );
    if (!pending || pending.isExpired()) this.rejectCallback();
    const identity = this.requireIdentity();
    if (
      pending.userId !== identity.userId ||
      pending.orgId !== identity.orgId
    ) {
      this.rejectCallback();
    }
    if (input.iss && input.iss !== pending.issuer) this.rejectCallback();
    if (input.error || !input.code) this.rejectCallback();
    const integration = this.requireOAuthIntegration(
      await this.access.validate(pending.integrationId),
    );
    const provider = this.providerFactory.create({
      integration,
      ...identity,
      pendingSession: pending,
    });
    const result = await this.callUpstream(
      integration,
      'token exchange',
      (fetchFn) =>
        auth(provider, {
          serverUrl: integration.serverUrl,
          authorizationCode: input.code,
          iss: pending.issuer,
          fetchFn,
        }),
    );
    if (result !== 'AUTHORIZED') this.rejectCallback();
    await this.mcpClientService.invalidateConnections(
      integration,
      identity.userId,
    );
    this.capabilityCache.invalidate(integration.id, identity.userId);
    return { integrationId: integration.id };
  }

  async disconnect(integrationId: UUID): Promise<void> {
    const integration = this.requireOAuthIntegration(
      await this.access.validate(integrationId),
    );
    const { userId } = this.requireIdentity();
    await this.mcpClientService.invalidateConnections(integration, userId);
    await this.revokeQuietly(integrationId, userId);
    await this.tokens.delete(integrationId, userId);
    this.capabilityCache.invalidate(integrationId, userId);
  }

  private async revokeQuietly(
    integrationId: UUID,
    userId: UUID,
  ): Promise<void> {
    try {
      const token = await this.tokens.findByIntegrationAndUser(
        integrationId,
        userId,
      );
      if (!token) return;
      const registration = await this.registrations.findByIntegrationAndIssuer(
        integrationId,
        token.issuer,
      );
      const metadata = registration?.discoveryMetadata?.[
        'authorizationServerMetadata'
      ] as Record<string, unknown> | undefined;
      const endpoint = metadata?.['revocation_endpoint'];
      if (typeof endpoint !== 'string') return;
      const body = new URLSearchParams({
        token: await this.encryption.decrypt(token.encryptedAccessToken),
        token_type_hint: 'access_token',
      });
      const headers: Record<string, string> = {
        'content-type': 'application/x-www-form-urlencoded',
      };
      if (registration?.encryptedClientSecret) {
        const secret = await this.encryption.decrypt(
          registration.encryptedClientSecret,
        );
        headers['authorization'] = `Basic ${Buffer.from(
          `${registration.clientId}:${secret}`,
        ).toString('base64')}`;
      } else if (registration) {
        body.set('client_id', registration.clientId);
      }
      await this.oauthFetch.fetch(endpoint, {
        method: 'POST',
        headers,
        body,
      });
    } catch {
      return;
    }
  }

  private requireOAuthIntegration(
    integration: object,
  ): SchemaConfiguredMcpIntegration {
    if (
      !(integration instanceof SchemaConfiguredMcpIntegration) ||
      !integration.configSchema.oauth
    ) {
      throw new BadRequestException('Integration does not support OAuth');
    }
    return integration;
  }

  private requireIdentity(): { userId: UUID; orgId: UUID } {
    const userId = this.context.get('userId');
    const orgId = this.context.get('orgId');
    if (!userId || !orgId)
      throw new BadRequestException('Invalid OAuth session');
    return { userId, orgId };
  }

  private rejectCallback(): never {
    throw new BadRequestException('OAuth authorization could not be completed');
  }

  private async requireProtectedResourceMetadata(
    integration: SchemaConfiguredMcpIntegration,
  ): Promise<void> {
    await this.callUpstream(integration, 'discovery', (fetchFn) =>
      discoverOAuthProtectedResourceMetadata(
        integration.serverUrl,
        undefined,
        fetchFn,
      ),
    );
  }

  private async callUpstream<T>(
    integration: SchemaConfiguredMcpIntegration,
    stage: McpOAuthStage,
    request: (fetchFn: typeof fetch) => Promise<T>,
  ): Promise<T> {
    const observer = observeOAuthResponses(this.oauthFetch.fetch);
    try {
      return await request(observer.fetch);
    } catch (error) {
      const response =
        observer.invalidResponse() ??
        (isJsonParseError(error) ? observer.lastResponse() : undefined);
      if (response) this.rejectInvalidResponse(integration, response);
      // SDK 2.x throws a plain Error for a 404 on the metadata document
      // instead of resolving undefined as its declaration comment says.
      if (isMissingResourceMetadata(observer.lastResponse())) {
        this.rejectMissingMetadata(integration);
      }
      this.rejectUnreachable(integration, stage, error);
    }
  }

  private rejectUnreachable(
    integration: SchemaConfiguredMcpIntegration,
    stage: McpOAuthStage,
    error: unknown,
  ): never {
    const transport = classifyTransportError(error);
    if (!transport) throw error;
    const diagnostics = {
      integrationId: integration.id,
      stage,
      code: transport.code,
    };
    this.logger.warn(diagnostics, 'MCP server unreachable during OAuth');
    throw new McpOAuthServerUnreachableError(
      integration.serverUrl,
      stage,
      error,
      diagnostics,
    );
  }

  private rejectMissingMetadata(
    integration: SchemaConfiguredMcpIntegration,
  ): never {
    this.logger.warn(
      { integrationId: integration.id },
      'MCP server publishes no OAuth protected-resource metadata',
    );
    throw new McpOAuthMetadataMissingError(integration.serverUrl, {
      integrationId: integration.id,
    });
  }

  private rejectInvalidResponse(
    integration: SchemaConfiguredMcpIntegration,
    response: ObservedOAuthResponse,
  ): never {
    const diagnostics = { integrationId: integration.id, ...response };
    this.logger.warn(diagnostics, 'MCP OAuth endpoint returned non-JSON');
    throw new McpOAuthInvalidResponseError(
      integration.serverUrl,
      response.stage,
      undefined,
      diagnostics,
    );
  }
}

// Name check instead of instanceof: undici's Response.json() may throw a
// SyntaxError from another realm (e.g. under Jest's VM sandbox).
function isJsonParseError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'SyntaxError'
  );
}

function isMissingResourceMetadata(
  response: ObservedOAuthResponse | undefined,
): boolean {
  return response?.status === 404 && response.stage === 'resource discovery';
}
