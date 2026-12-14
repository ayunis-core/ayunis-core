import { reportUnexpectedError } from 'src/common/errors/report-unexpected-error.helper';
import { mcpConnectionFailure } from 'src/domain/mcp/application/util/mcp-connection-failure.util';
import { McpRuntimeConnectionError } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import type { Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import {
  McpAuthenticationError,
  McpToolTimeoutError,
  McpUserAuthorizationRequiredError,
} from 'src/domain/mcp/application/mcp.errors';
import type { McpOAuthUserTokenRepositoryPort } from 'src/domain/mcp/application/ports/mcp-oauth-user-token.repository.port';
import type { McpCapabilityCacheService } from 'src/domain/mcp/application/services/mcp-capability-cache.service';

interface McpOperationErrorContext {
  error: unknown;
  integration: McpIntegration;
  operation: string;
  userId?: UUID;
  oauthTokens?: McpOAuthUserTokenRepositoryPort;
  capabilityCache?: McpCapabilityCacheService;
  logger: Logger;
  /**
   * False for a connection check the caller asked for: its failure is that
   * caller's answer, not an incident (AYC-2380).
   */
  report: boolean;
}

export async function handleMcpOperationError({
  error,
  integration,
  operation,
  userId,
  oauthTokens,
  capabilityCache,
  logger,
  report,
}: McpOperationErrorContext): Promise<never> {
  if (isOAuthAuthorizationFailure(error, integration, userId)) {
    await oauthTokens?.delete(integration.id, userId as UUID);
    capabilityCache?.invalidate(integration.id, userId);
    throw new McpUserAuthorizationRequiredError(
      integration.id,
      integration.name,
    );
  }
  if ((error as { status?: number }).status === 401) {
    logger.warn(
      { integrationId: integration.id, operation },
      'Authentication failed for MCP operation',
    );
    integration.updateConnectionStatus('error', 'Authentication failed');
    throw new McpAuthenticationError('Invalid authentication credentials');
  }
  const failure = mcpConnectionFailure(error);
  if (failure) {
    logger.warn(
      { integrationId: integration.id, operation, failure },
      'MCP connection unavailable',
    );
    const safeError = new McpRuntimeConnectionError(failure);
    if (report) reportUnexpectedError(safeError);
    throw safeError;
  }
  // Tool calls report execution deadlines when building their soft result.
  if (
    report &&
    error instanceof McpToolTimeoutError &&
    operation !== 'callTool'
  ) {
    reportUnexpectedError(error);
  }
  logger.error(
    { err: error as Error, integrationId: integration.id, operation },
    'Failed to execute MCP operation',
  );
  throw error;
}

function isOAuthAuthorizationFailure(
  error: unknown,
  integration: McpIntegration,
  userId?: UUID,
): boolean {
  if (
    !userId ||
    !(integration instanceof SchemaConfiguredMcpIntegration) ||
    !integration.configSchema.oauth
  ) {
    return false;
  }
  const name = error instanceof Error ? error.name : '';
  return (
    (error as { status?: number }).status === 401 ||
    [
      'InsufficientScopeError',
      'IssuerMismatchError',
      'AuthorizationServerMismatchError',
    ].includes(name)
  );
}
