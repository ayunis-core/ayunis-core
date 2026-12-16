import { randomUUID, type UUID } from 'crypto';
import type { AddMcpIntegrationToThreadUseCase } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.use-case';
import { AddMcpIntegrationToThreadCommand } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.command';
import type { DiscoverMcpCapabilitiesUseCase } from 'src/domain/mcp/application/use-cases/discover-mcp-capabilities/discover-mcp-capabilities.use-case';
import type { DiscoverMcpCapabilitiesQuery } from 'src/domain/mcp/application/use-cases/discover-mcp-capabilities/discover-mcp-capabilities.query';
import { McpTool } from 'src/domain/mcp/domain/mcp-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ActivateMcpTool } from 'src/domain/tools/domain/tools/activate-mcp-tool.entity';
import { ActivateMcpToolHandler } from './activate-mcp-tool.handler';

const OPENPROJECT_A = 'aaaaaaaa-0000-4000-8000-000000000001' as UUID;
const OPENPROJECT_B = 'bbbbbbbb-0000-4000-8000-000000000002' as UUID;
const OX = 'cccccccc-0000-4000-8000-000000000003' as UUID;

describe('ActivateMcpToolHandler', () => {
  const threadId = randomUUID();
  const orgId = randomUUID();
  const tool = new ActivateMcpTool(
    new Map([
      ['OpenProject (aaaaaaaa)', OPENPROJECT_A],
      ['OpenProject (bbbbbbbb)', OPENPROJECT_B],
      ['OX', OX],
    ]),
  );

  function setup(unreachable: UUID[] = []) {
    const attach = jest.fn().mockResolvedValue(undefined);
    const discover = jest.fn((query: DiscoverMcpCapabilitiesQuery) => {
      if (unreachable.includes(query.integrationId)) {
        return Promise.reject(new Error('connect ECONNREFUSED'));
      }
      return Promise.resolve({
        tools: [
          new McpTool(
            'search_work_packages',
            'Search',
            {},
            query.integrationId,
          ),
          new McpTool('create_work_package', 'Create', {}, query.integrationId),
        ],
        resources: [],
        prompts: [],
        returnsPii: false,
      });
    });
    const handler = new ActivateMcpToolHandler(
      { execute: attach } as unknown as AddMcpIntegrationToThreadUseCase,
      { execute: discover } as unknown as DiscoverMcpCapabilitiesUseCase,
    );
    const run = (input: Record<string, unknown>) =>
      handler.execute({ tool, input, context: { orgId, threadId } });
    return { attach, run };
  }

  it('attaches each requested integration once, the one its key names, and reports its tools', async () => {
    const { attach, run } = setup();

    const result = await run({
      integrations: ['OpenProject (bbbbbbbb)', 'OX', 'OpenProject (bbbbbbbb)'],
    });

    expect(attach).toHaveBeenCalledWith(
      new AddMcpIntegrationToThreadCommand(threadId, [OPENPROJECT_B, OX]),
    );
    expect(result).toContain(
      'OpenProject (bbbbbbbb): activated, tools: search_work_packages, create_work_package',
    );
    expect(result).toContain(
      'OX: activated, tools: search_work_packages, create_work_package',
    );
  });

  it('attaches an integration that cannot be reached and reports it as unreachable', async () => {
    const { attach, run } = setup([OX]);

    const result = await run({ integrations: ['OX'] });

    expect(attach).toHaveBeenCalledWith(
      new AddMcpIntegrationToThreadCommand(threadId, [OX]),
    );
    expect(result).toContain(
      'OX: activated, but it could not be reached, so its tools are not available',
    );
    expect(result).not.toContain('available now');
  });

  it.each([
    ['an unknown integration', ['HubSpot']],
    [
      'the bare name of a shared one next to a valid key',
      ['OX', 'OpenProject'],
    ],
  ])(
    'rejects %s with the valid keys and attaches nothing',
    async (_label, integrations) => {
      const { attach, run } = setup();

      const error = await run({ integrations }).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ToolExecutionFailedError);
      expect((error as ToolExecutionFailedError).exposeToLLM).toBe(true);
      expect((error as Error).message).toContain(
        'Valid integrations: OpenProject (aaaaaaaa), OpenProject (bbbbbbbb), OX.',
      );
      expect(attach).not.toHaveBeenCalled();
    },
  );
});
