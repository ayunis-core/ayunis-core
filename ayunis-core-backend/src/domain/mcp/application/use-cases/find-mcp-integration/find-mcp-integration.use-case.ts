import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMcpError } from 'src/domain/mcp/application/mcp.errors';
import { McpIntegrationsRepositoryPort } from 'src/domain/mcp/application/ports/mcp-integrations.repository.port';
import { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { FindMcpIntegrationQuery } from './find-mcp-integration.query';

/**
 * Not scoped to the caller's organization: the caller must compare the
 * integration's `orgId` with its own before acting on it.
 */
@Injectable()
export class FindMcpIntegrationUseCase {
  private readonly logger = new Logger(FindMcpIntegrationUseCase.name);

  constructor(private readonly repository: McpIntegrationsRepositoryPort) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(
    query: FindMcpIntegrationQuery,
  ): Promise<McpIntegration | null> {
    this.logger.log({ id: query.integrationId }, 'findMcpIntegration');
    return this.repository.findById(query.integrationId);
  }
}
