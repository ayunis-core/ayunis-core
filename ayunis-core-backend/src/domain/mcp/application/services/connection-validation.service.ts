import { Injectable } from '@nestjs/common';
import { ValidateMcpIntegrationUseCase } from 'src/domain/mcp/application/use-cases/validate-mcp-integration/validate-mcp-integration.use-case';
import { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';

/**
 * Validates an MCP integration's connection and persists the resulting status.
 * Never throws — captures all errors as connection status updates.
 * Integrations that need each user's own details are left untouched: this
 * organization-level test runs without those details and can't succeed.
 */
@Injectable()
export class ConnectionValidationService {
  constructor(
    private readonly validateUseCase: ValidateMcpIntegrationUseCase,
    private readonly repository: McpIntegrationsRepositoryPort,
  ) {}

  async validateAndUpdateStatus(
    integration: McpIntegration,
  ): Promise<McpIntegration> {
    if (
      integration instanceof SchemaConfiguredMcpIntegration &&
      integration.requiresUserAuthorization
    ) {
      return integration;
    }

    try {
      const result = await this.validateUseCase.execute({
        integrationId: integration.id,
      });

      if (result.isValid) {
        integration.updateConnectionStatus('connected');
      } else {
        integration.updateConnectionStatus(
          'error',
          result.errorMessage ?? 'Validation failed',
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? `Validation failed: ${error.message}`
          : 'Validation failed: Unknown error';
      integration.updateConnectionStatus('error', errorMessage);
    }

    return this.repository.save(integration);
  }
}
