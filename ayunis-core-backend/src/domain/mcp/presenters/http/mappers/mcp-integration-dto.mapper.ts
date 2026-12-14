import { Injectable } from '@nestjs/common';
import { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { McpIntegrationKind } from 'src/domain/mcp/domain/value-objects/mcp-integration-kind.enum';
import { BearerMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/bearer-mcp-integration-auth.entity';
import { CustomHeaderMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/custom-header-mcp-integration-auth.entity';
import { OAuthMcpIntegrationAuth } from 'src/domain/mcp/domain/auth/oauth-mcp-integration-auth.entity';
import { McpIntegrationResponseDto } from 'src/domain/mcp/presenters/http/dtos/mcp-integration-response.dto';
import { PredefinedMcpIntegration } from 'src/domain/mcp/domain';
import { MarketplaceMcpIntegration } from 'src/domain/mcp/domain/integrations/marketplace-mcp-integration.entity';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import {
  ConfigField,
  isSystemFixedField,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import { SECRET_MASK } from 'src/domain/mcp/domain/value-objects/secret-mask.constant';

/**
 * Mapper for converting MCP integration entities to DTOs.
 */
@Injectable()
export class McpIntegrationDtoMapper {
  /**
   * Converts an MCP integration entity to a response DTO.
   * Handles predefined, custom, and marketplace integration types.
   * IMPORTANT: Never includes authentication credentials in the response.
   *
   * @param integration - The MCP integration entity
   * @returns The DTO representation
   */
  toDto(
    integration: McpIntegration,
    userAuthorized?: boolean,
    oauthClientConfigured?: boolean,
  ): McpIntegrationResponseDto {
    const type = this.resolveType(integration);

    const auth = integration.auth;
    const hasCredentials = auth.hasCredentials();

    const baseDto: McpIntegrationResponseDto = {
      id: integration.id,
      name: integration.name,
      type,
      enabled: integration.enabled,
      organizationId: integration.orgId,
      authMethod: integration.getAuthType(),
      authHeaderName: this.getAuthHeaderName(auth),
      hasCredentials: hasCredentials,
      connectionStatus: integration.connectionStatus,
      lastConnectionError: integration.lastConnectionError,
      lastConnectionCheck: integration.lastConnectionCheck,
      createdAt: integration.createdAt,
      updatedAt: integration.updatedAt,
      returnsPii: integration.returnsPii,
      description: integration.description,
      instructions: integration.instructions,
    };

    // Add type-specific fields
    if (integration instanceof SchemaConfiguredMcpIntegration) {
      this.applyConfigFields(
        baseDto,
        integration,
        userAuthorized,
        oauthClientConfigured,
      );
      if (integration instanceof MarketplaceMcpIntegration) {
        this.applyMarketplaceFields(baseDto, integration);
      } else {
        baseDto.serverUrl = integration.serverUrl;
      }
    } else if (integration instanceof PredefinedMcpIntegration) {
      baseDto.slug = integration.slug;
      baseDto.serverUrl = undefined; // Not exposed for predefined
    } else {
      baseDto.slug = undefined;
      baseDto.serverUrl = integration.serverUrl;
    }

    return baseDto;
  }

  private applyMarketplaceFields(
    baseDto: McpIntegrationResponseDto,
    integration: MarketplaceMcpIntegration,
  ): void {
    baseDto.marketplaceIdentifier = integration.marketplaceIdentifier;
    baseDto.logoUrl = integration.logoUrl;
    baseDto.customerProvidesServerUrl = integration.customerProvidesServerUrl;
    baseDto.serverUrlHint = integration.serverUrlHint;
    // A fixed marketplace URL is operated by the vendor and stays hidden.
    baseDto.serverUrl = integration.customerProvidesServerUrl
      ? integration.serverUrl
      : undefined;
  }

  private applyConfigFields(
    baseDto: McpIntegrationResponseDto,
    integration: SchemaConfiguredMcpIntegration,
    userAuthorized?: boolean,
    oauthClientConfigured?: boolean,
  ): void {
    baseDto.configSchema = {
      authType: integration.configSchema.authType,
      orgFields: integration.configSchema.orgFields,
      userFields: integration.configSchema.userFields,
      oauth: integration.configSchema.oauth,
    };
    baseDto.oauthClientConfigured = oauthClientConfigured ?? false;
    baseDto.hasUserFields = integration.configSchema.userFields.length > 0;
    baseDto.userAuthorizationRequired = integration.requiresUserAuthorization;
    baseDto.userAuthorized = userAuthorized;
    baseDto.orgConfigValues = this.buildMaskedOrgConfigValues(
      integration.configSchema.orgFields,
      integration.orgConfigValues,
    );
    baseDto.slug = undefined;
  }

  private resolveType(
    integration: McpIntegration,
  ): 'predefined' | 'custom' | 'marketplace' {
    switch (integration.kind) {
      case McpIntegrationKind.PREDEFINED:
        return 'predefined';
      case McpIntegrationKind.CUSTOM:
        return 'custom';
      case McpIntegrationKind.MARKETPLACE:
        return 'marketplace';
    }
  }

  /**
   * Gets the auth header name from the integration if applicable.
   * @param integration - The MCP integration entity
   * @returns The auth header name or undefined
   */
  private getAuthHeaderName(
    auth:
      | BearerMcpIntegrationAuth
      | CustomHeaderMcpIntegrationAuth
      | OAuthMcpIntegrationAuth
      | McpIntegration['auth'],
  ): string | undefined {
    if (auth instanceof BearerMcpIntegrationAuth) {
      return auth.getAuthHeaderName();
    }
    if (auth instanceof CustomHeaderMcpIntegrationAuth) {
      return auth.getAuthHeaderName();
    }
    if (auth instanceof OAuthMcpIntegrationAuth) {
      return auth.getAuthHeaderName();
    }
    return undefined;
  }

  /**
   * Builds masked org config values for the response DTO.
   * Non-secret fields include plaintext values.
   * Secret fields are masked with "••••••".
   * Fixed-value fields (those with a `value` in the schema) are excluded.
   */
  private buildMaskedOrgConfigValues(
    orgFields: ConfigField[],
    orgConfigValues: Record<string, string>,
  ): Record<string, string> {
    const masked: Record<string, string> = {};

    for (const field of orgFields) {
      // Skip system-fixed fields — admin didn't provide them
      if (isSystemFixedField(field)) {
        continue;
      }

      if (!(field.key in orgConfigValues)) {
        continue;
      }
      const currentValue = orgConfigValues[field.key];

      if (field.type === 'secret') {
        masked[field.key] = SECRET_MASK;
      } else {
        masked[field.key] = currentValue;
      }
    }

    return masked;
  }

  /**
   * Converts an array of MCP integration entities to DTOs.
   *
   * @param integrations - Array of MCP integration entities
   * @returns Array of DTO representations
   */
  toDtoArray(integrations: McpIntegration[]): McpIntegrationResponseDto[] {
    return integrations.map((integration) => this.toDto(integration));
  }
}
