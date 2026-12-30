import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { UUID } from 'crypto';
import { SetUserMcpConfigCommand } from './set-user-mcp-config.command';
import { UserMcpConfigResult } from 'src/domain/mcp/application/use-cases/get-user-mcp-config/get-user-mcp-config.use-case';
import { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import { McpIntegrationUserConfigRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integration-user-config.repository.port';
import { ContextService } from 'src/common/context/services/context.service';
import { McpIntegrationUserConfig } from 'src/domain/mcp/domain/mcp-integration-user-config.entity';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import { mergeUserConfigValues } from 'src/domain/mcp/domain/config-value-merge';
import {
  assertKnownConfigKeys,
  assertRequiredConfigValues,
  type ConfigField,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';
import { SECRET_MASK } from 'src/domain/mcp/domain/value-objects/secret-mask.constant';
import { McpConfigService } from 'src/domain/mcp/application/services/mcp-config.service';
import { McpCapabilityCacheService } from 'src/domain/mcp/application/services/mcp-capability-cache.service';
import {
  McpIntegrationNotFoundError,
  McpIntegrationAccessDeniedError,
  McpIntegrationNotConfigurableError,
  McpNoUserFieldsError,
  UnexpectedMcpError,
} from 'src/domain/mcp/application/mcp.errors';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { McpConfigChangedError } from 'src/domain/mcp/application/mcp-credential-verification.error';
import { McpClientService } from 'src/domain/mcp/application/services/mcp-client.service';

@Injectable()
export class SetUserMcpConfigUseCase {
  private readonly logger = new Logger(SetUserMcpConfigUseCase.name);

  constructor(
    private readonly integrationRepository: McpIntegrationsRepositoryPort,
    private readonly userConfigRepository: McpIntegrationUserConfigRepositoryPort,
    private readonly contextService: ContextService,
    private readonly configService: McpConfigService,
    private readonly capabilityCache: McpCapabilityCacheService,
    private readonly mcpClientService: McpClientService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(
    command: SetUserMcpConfigCommand,
  ): Promise<UserMcpConfigResult> {
    this.logger.log({ integrationId: command.integrationId }, 'execute');

    const userId = this.contextService.get('userId');
    if (!userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    const orgId = this.requireOrgId();

    const configurableIntegration =
      await this.getConfigurableIntegrationOrThrow(
        command.integrationId,
        orgId,
      );
    const { userFields } = configurableIntegration.configSchema;

    if (userFields.length === 0) {
      throw new McpNoUserFieldsError(command.integrationId);
    }

    assertKnownConfigKeys(userFields, command.configValues);

    const existing = await this.userConfigRepository.findByIntegrationAndUser(
      command.integrationId,
      userId,
    );

    const mergedValues = await this.configService.encryptPlaintextSecrets(
      mergeUserConfigValues(
        existing?.configValues ?? {},
        command.configValues,
        userFields,
      ),
    );

    assertRequiredConfigValues(userFields, mergedValues);

    await this.mcpClientService.verifyUserConfig(
      configurableIntegration,
      userId,
      mergedValues,
    );

    const saved = await this.saveConfig(
      configurableIntegration,
      userId,
      mergedValues,
      existing,
    );

    await this.mcpClientService.invalidateConnections(
      configurableIntegration,
      userId,
    );
    this.capabilityCache.invalidate(command.integrationId, userId);

    return this.maskResult(saved.configValues, userFields);
  }

  private requireOrgId(): UUID {
    const orgId = this.contextService.get('orgId');
    if (!orgId) throw new UnauthorizedException('User not authenticated');
    return orgId;
  }

  private async getConfigurableIntegrationOrThrow(
    integrationId: UUID,
    orgId: UUID,
  ): Promise<SchemaConfiguredMcpIntegration> {
    const integration =
      await this.integrationRepository.findById(integrationId);

    if (!integration) {
      throw new McpIntegrationNotFoundError(integrationId);
    }

    if (integration.orgId !== orgId) {
      throw new McpIntegrationAccessDeniedError(integrationId);
    }

    if (!(integration instanceof SchemaConfiguredMcpIntegration)) {
      throw new McpIntegrationNotConfigurableError(integrationId);
    }

    return integration;
  }

  private async saveConfig(
    integration: SchemaConfiguredMcpIntegration,
    userId: UUID,
    encryptedValues: Record<string, string>,
    existing: McpIntegrationUserConfig | null,
  ): Promise<McpIntegrationUserConfig> {
    const candidate = new McpIntegrationUserConfig({
      id: existing?.id,
      integrationId: integration.id,
      userId,
      configValues: encryptedValues,
      createdAt: existing?.createdAt,
    });
    const saved = await this.userConfigRepository.saveVerified(
      candidate,
      integration,
      existing,
    );
    if (!saved) throw new McpConfigChangedError();
    return candidate;
  }

  private maskResult(
    configValues: Record<string, string>,
    userFields: ConfigField[],
  ): UserMcpConfigResult {
    const secretKeys = new Set(
      userFields.filter((f) => f.type === 'secret').map((f) => f.key),
    );

    const maskedValues: Record<string, string> = {};
    for (const [key, value] of Object.entries(configValues)) {
      maskedValues[key] = secretKeys.has(key) ? SECRET_MASK : value;
    }

    return { hasConfig: true, configValues: maskedValues };
  }
}
