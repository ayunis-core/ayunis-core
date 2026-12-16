import { Injectable, Logger } from '@nestjs/common';
import { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { AddMcpIntegrationToThreadCommand } from './add-mcp-integration-to-thread.command';
import { ContextService } from 'src/common/context/services/context.service';
import { UnexpecteThreadError } from 'src/domain/threads/application/threads.errors';
import { GetMcpIntegrationsByIdsUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.use-case';
import { GetMcpIntegrationsByIdsQuery } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.query';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';

/**
 * Attaches integrations of the caller's org to the thread; those it already
 * holds stay attached once. Attaches nothing when one of them is not in the
 * org (`McpIntegrationNotFoundError`) or the user cannot reach the thread
 * (`ThreadNotFoundError`).
 */
@Injectable()
export class AddMcpIntegrationToThreadUseCase {
  private readonly logger = new Logger(AddMcpIntegrationToThreadUseCase.name);

  constructor(
    private readonly threadsRepository: ThreadsRepository,
    private readonly contextService: ContextService,
    private readonly getMcpIntegrationsByIdsUseCase: GetMcpIntegrationsByIdsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpecteThreadError)
  async execute(command: AddMcpIntegrationToThreadCommand): Promise<void> {
    this.logger.log(
      {
        threadId: command.threadId,
        mcpIntegrationIds: command.mcpIntegrationIds,
      },
      'execute',
    );

    const { userId } = getRequiredUserContext(this.contextService);
    const requestedIds = [...new Set(command.mcpIntegrationIds)];

    const integrations = await this.getMcpIntegrationsByIdsUseCase.execute(
      new GetMcpIntegrationsByIdsQuery(requestedIds),
    );
    const foundIds = new Set(integrations.map((integration) => integration.id));
    const missingId = requestedIds.find((id) => !foundIds.has(id));
    if (missingId) {
      throw new McpIntegrationNotFoundError(missingId);
    }

    await this.threadsRepository.addMcpIntegrations({
      threadId: command.threadId,
      userId,
      mcpIntegrationIds: requestedIds,
    });
  }
}
