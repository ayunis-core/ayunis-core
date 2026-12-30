import type { UUID } from 'crypto';
import type { McpIntegrationAuth } from 'src/domain/mcp/domain/auth/mcp-integration-auth.entity';
import { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { McpValidationFailedError } from 'src/domain/mcp/domain/mcp.errors';
import { assertValidMcpServerUrl } from 'src/domain/mcp/domain/value-objects/mcp-server-url';
import type { McpOAuthUserToken } from 'src/domain/mcp/domain/mcp-oauth-user-token.entity';
import type { IntegrationConfigSchema } from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import {
  fieldRequiresInput,
  missingRequiredKeys,
  normalizeIntegrationConfigSchema,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';

export abstract class SchemaConfiguredMcpIntegration extends McpIntegration {
  private _serverUrl: string;
  private _configSchema: IntegrationConfigSchema;
  private _orgConfigValues: Record<string, string>;

  protected constructor(params: {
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
    super(params);
    this._serverUrl = params.serverUrl;
    this._configSchema = normalizeIntegrationConfigSchema(params.configSchema);
    this._orgConfigValues = { ...params.orgConfigValues };
  }

  get serverUrl(): string {
    return this._serverUrl;
  }

  /**
   * OAuth clients are registered on one server, so a static client must be
   * replaced together with the URL.
   */
  assertServerUrlChangeAllowed(
    serverUrl: string,
    { replacesOAuthClient }: { replacesOAuthClient: boolean },
  ): void {
    this.assertServerUrlEditable();
    assertValidMcpServerUrl(serverUrl);
    if (
      serverUrl !== this._serverUrl &&
      !replacesOAuthClient &&
      this.configSchema.oauth?.clientRegistration === 'static'
    ) {
      throw new McpValidationFailedError(
        this.id,
        this.name,
        'Changing the server URL requires a new OAuth client registered on the new server.',
        'oauthClient',
      );
    }
  }

  changeServerUrl(
    serverUrl: string,
    options: { replacesOAuthClient: boolean },
  ): void {
    this.assertServerUrlChangeAllowed(serverUrl, options);
    this._serverUrl = serverUrl;
    this.touch();
  }

  /** Throws when the organization does not control the server URL. */
  protected abstract assertServerUrlEditable(): void;

  get orgConfigValues(): Record<string, string> {
    return { ...this._orgConfigValues };
  }

  get configSchema(): IntegrationConfigSchema {
    return this._configSchema;
  }

  updateConfigSchema(schema: IntegrationConfigSchema): void {
    this._configSchema = normalizeIntegrationConfigSchema(schema);
    this.touch();
  }

  updateOrgConfigValues(values: Record<string, string>): void {
    this._orgConfigValues = { ...values };
    this.touch();
  }

  get requiresUserAuthorization(): boolean {
    return (
      Boolean(this.configSchema.oauth) ||
      this.configSchema.userFields.some(fieldRequiresInput)
    );
  }

  isAuthorizedFor(
    userConfigValues: Record<string, string> | null,
    token: McpOAuthUserToken | null,
  ): boolean {
    if (!this.hasRequiredUserValues(userConfigValues)) return false;
    return !this.configSchema.oauth || Boolean(token?.isUsable());
  }

  hasRequiredUserValues(
    userConfigValues: Record<string, string> | null,
  ): boolean {
    return (
      missingRequiredKeys(this.configSchema.userFields, userConfigValues ?? {})
        .length === 0
    );
  }
}
