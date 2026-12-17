import { randomUUID, type UUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import { getFromUserContext } from 'src/common/context/testing/context.fixtures';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';
import type { GetMcpIntegrationsByIdsUseCase } from 'src/domain/mcp/application/use-cases/get-mcp-integrations-by-ids/get-mcp-integrations-by-ids.use-case';
import type { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import type { ThreadsRepository } from 'src/domain/threads/application/ports/threads.repository.port';
import { AddMcpIntegrationToThreadCommand } from './add-mcp-integration-to-thread.command';
import { AddMcpIntegrationToThreadUseCase } from './add-mcp-integration-to-thread.use-case';

describe('AddMcpIntegrationToThreadUseCase', () => {
  const userId = randomUUID();
  const threadId = randomUUID();
  const hubspot = randomUUID();
  const openProject = randomUUID();
  const otherOrgIntegration = randomUUID();

  let addMcpIntegrations: jest.Mock;
  let useCase: AddMcpIntegrationToThreadUseCase;

  beforeEach(() => {
    addMcpIntegrations = jest.fn().mockResolvedValue(undefined);
    // GetMcpIntegrationsByIdsUseCase returns only the caller's org's integrations.
    const ownOrg = new Set<UUID>([hubspot, openProject]);
    const getMcpIntegrationsByIds = {
      execute: jest.fn(({ integrationIds }: { integrationIds: UUID[] }) =>
        Promise.resolve(
          integrationIds
            .filter((id) => ownOrg.has(id))
            .map((id) => ({ id }) as McpIntegration),
        ),
      ),
    } as unknown as GetMcpIntegrationsByIdsUseCase;
    useCase = new AddMcpIntegrationToThreadUseCase(
      { addMcpIntegrations } as unknown as ThreadsRepository,
      {
        get: jest.fn(getFromUserContext({ userId, orgId: randomUUID() })),
      } as unknown as ContextService,
      getMcpIntegrationsByIds,
    );
  });

  it('attaches several integrations of the org at once, each once', async () => {
    await useCase.execute(
      new AddMcpIntegrationToThreadCommand(threadId, [
        hubspot,
        openProject,
        hubspot,
      ]),
    );

    expect(addMcpIntegrations).toHaveBeenCalledWith({
      threadId,
      userId,
      mcpIntegrationIds: [hubspot, openProject],
    });
  });

  it('attaches none of them when one belongs to another org', async () => {
    await expect(
      useCase.execute(
        new AddMcpIntegrationToThreadCommand(threadId, [
          hubspot,
          otherOrgIntegration,
        ]),
      ),
    ).rejects.toBeInstanceOf(McpIntegrationNotFoundError);
    expect(addMcpIntegrations).not.toHaveBeenCalled();
  });
});
