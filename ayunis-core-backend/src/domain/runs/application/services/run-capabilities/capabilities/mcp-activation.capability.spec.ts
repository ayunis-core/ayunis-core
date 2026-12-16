import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { ContextService } from 'src/common/context/services/context.service';
import { ListAvailableMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-available-mcp-integrations/list-available-mcp-integrations.use-case';
import type { McpIntegration } from 'src/domain/mcp/domain/mcp-integration.entity';
import { McpIntegrationUserConfig } from 'src/domain/mcp/domain/mcp-integration-user-config.entity';
import { McpOAuthUserToken } from 'src/domain/mcp/domain/mcp-oauth-user-token.entity';
import { aCustomMcpIntegration } from 'src/domain/mcp/testing/mcp-integration.fixtures';
import { ActivateMcpTool } from 'src/domain/tools/domain/tools/activate-mcp-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { PromptSlot } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  aCapabilityContext,
  aThread,
  createAssembleToolUseCase,
  sectionsIn,
  TEST_ORG_ID,
  TEST_USER_ID,
  toolNames,
} from 'src/domain/runs/testing/run-capability.fixture';
import {
  createMcpActivationHook,
  McpActivationCapability,
} from './mcp-activation.capability';

const COLLEAGUE_ID = '55555555-5555-4555-8555-555555555555' as UUID;

const integration = (
  id: string,
  name: string,
  overrides: Parameters<typeof aCustomMcpIntegration>[0] = {},
) =>
  aCustomMcpIntegration({
    id: id as UUID,
    orgId: TEST_ORG_ID,
    name,
    ...overrides,
  });

const personalToken = (id: string, name: string) =>
  integration(id, name, {
    configSchema: {
      authType: 'CUSTOM',
      orgFields: [],
      userFields: [
        {
          key: 'token',
          label: 'Personal access token',
          type: 'secret',
          headerName: 'X-Api-Key',
          required: true,
        },
      ],
    },
  });

const oauth = (id: string, name: string) =>
  integration(id, name, {
    configSchema: {
      authType: 'OAUTH',
      orgFields: [],
      userFields: [],
      oauth: { clientRegistration: 'automatic' },
    },
  });

const OPENPROJECT = integration(
  'aaaaaaaa-0000-4000-8000-000000000001',
  'OpenProject',
);
const HUBSPOT = integration('bbbbbbbb-0000-4000-8000-000000000002', 'HubSpot', {
  enabled: false,
});
const OX = personalToken('cccccccc-0000-4000-8000-000000000003', 'OX');
const JIRA = oauth('dddddddd-0000-4000-8000-000000000004', 'Jira');
const ARCHIV = integration('eeeeeeee-0000-4000-8000-000000000005', 'Archiv');

interface Org {
  integrations: McpIntegration[];
  configs?: McpIntegrationUserConfig[];
  tokens?: McpOAuthUserToken[];
}

interface Principal {
  userId?: UUID;
  /** An API key carries the org but no user. */
  apiKey?: boolean;
}

function contextOf({ userId = TEST_USER_ID, apiKey = false }: Principal) {
  const values: Record<string, unknown> = apiKey
    ? { orgId: TEST_ORG_ID, apiKeyId: '66666666-6666-4666-8666-666666666666' }
    : {
        userId,
        orgId: TEST_ORG_ID,
        role: UserRole.USER,
        systemRole: SystemRole.CUSTOMER,
      };
  return { get: (key: string) => values[key] } as unknown as ContextService;
}

function buildCapability(org: Org, principal: Principal = {}) {
  const contextService = contextOf(principal);
  const forUser = <T extends { integrationId: UUID; userId: UUID }>(
    entries: T[] = [],
  ) =>
    jest.fn((ids: UUID[], userId: UUID) =>
      Promise.resolve(
        entries.filter(
          (entry) =>
            ids.includes(entry.integrationId) && entry.userId === userId,
        ),
      ),
    );
  const listAvailable = new ListAvailableMcpIntegrationsUseCase(
    {
      findAll: (orgId: UUID, filter?: { enabled?: boolean }) =>
        Promise.resolve(
          org.integrations.filter(
            (entry) =>
              entry.orgId === orgId &&
              (filter?.enabled === undefined ||
                entry.enabled === filter.enabled),
          ),
        ),
    } as never,
    { findByIntegrationIdsAndUser: forUser(org.configs) } as never,
    contextService,
    { findForUser: () => Promise.resolve([]) } as never,
    { findByIntegrationIdsAndUser: forUser(org.tokens) } as never,
  );
  return new McpActivationCapability(
    createAssembleToolUseCase(),
    listAvailable,
    contextService,
  );
}

function activateTool(contribution: { tools?: readonly unknown[] }) {
  const [tool] = contribution.tools ?? [];
  expect(tool).toBeInstanceOf(ActivateMcpTool);
  return tool as ActivateMcpTool;
}

const catalogIn = (contribution: Parameters<typeof sectionsIn>[0]) =>
  sectionsIn(contribution, PromptSlot.TOOL_USAGE).join('\n');

describe('McpActivationCapability', () => {
  it('lists the enabled integrations the user can use that the chat does not have, by name', async () => {
    const capability = buildCapability({
      integrations: [OPENPROJECT, HUBSPOT, OX, JIRA, ARCHIV],
    });

    const contribution = await capability.contribute(
      aCapabilityContext({
        thread: aThread({ mcpIntegrationIds: [ARCHIV.id] }),
      }),
    );

    expect(toolNames(contribution)).toEqual([ToolType.ACTIVATE_MCP]);
    expect([...activateTool(contribution).integrationIdsByKey]).toEqual([
      ['OpenProject', OPENPROJECT.id],
    ]);
    const catalog = catalogIn(contribution);
    expect(catalog).toContain('<integration>OpenProject</integration>');
    expect(catalog).toContain('call activate_mcp');
    for (const left of ['HubSpot', 'OX', 'Jira', 'Archiv']) {
      expect(catalog).not.toContain(left);
    }
  });

  it('lists an integration needing personal credentials only for the user who saved them, not for a colleague', async () => {
    const org: Org = {
      integrations: [OX],
      configs: [
        new McpIntegrationUserConfig({
          integrationId: OX.id,
          userId: TEST_USER_ID,
          configValues: { token: 'ox-personal-token' },
        }),
      ],
    };

    const withCredentials =
      await buildCapability(org).contribute(aCapabilityContext());
    const colleague = await buildCapability(org, {
      userId: COLLEAGUE_ID,
    }).contribute(aCapabilityContext({ userId: COLLEAGUE_ID }));

    expect([...activateTool(withCredentials).integrationIdsByKey]).toEqual([
      ['OX', OX.id],
    ]);
    expect(toolNames(colleague)).toEqual([]);
    expect(catalogIn(colleague)).toBe('');
  });

  it('lists an OAuth integration only once the user has connected it', async () => {
    const org: Org = {
      integrations: [JIRA],
      tokens: [
        new McpOAuthUserToken({
          integrationId: JIRA.id,
          userId: TEST_USER_ID,
          issuer: 'https://auth.atlassian.example',
          encryptedAccessToken: 'encrypted',
          encryptedRefreshToken: 'encrypted-refresh',
        }),
      ],
    };

    const connected =
      await buildCapability(org).contribute(aCapabilityContext());
    const notConnected = await buildCapability(org, {
      userId: COLLEAGUE_ID,
    }).contribute(aCapabilityContext({ userId: COLLEAGUE_ID }));

    expect(catalogIn(connected)).toContain('<integration>Jira</integration>');
    expect(toolNames(notConnected)).toEqual([]);
  });

  it('gives integrations sharing a name distinct keys, each activating its own integration', async () => {
    const second = integration(
      'ffffffff-0000-4000-8000-000000000006',
      'OpenProject',
    );
    const capability = buildCapability({
      integrations: [second, ARCHIV, OPENPROJECT],
    });

    const contribution = await capability.contribute(aCapabilityContext());

    expect([...activateTool(contribution).integrationIdsByKey]).toEqual([
      ['Archiv', ARCHIV.id],
      ['OpenProject (aaaaaaaa)', OPENPROJECT.id],
      ['OpenProject (ffffffff)', second.id],
    ]);
  });

  it('escapes integration names in the catalog', async () => {
    const capability = buildCapability({
      integrations: [integration(OPENPROJECT.id, 'Bau & Planung <Archiv>')],
    });

    const contribution = await capability.contribute(aCapabilityContext());

    expect(catalogIn(contribution)).toContain(
      '<integration>Bau &amp; Planung &lt;Archiv&gt;</integration>',
    );
  });

  it('offers neither catalog nor tool to an API-key run', async () => {
    const capability = buildCapability(
      { integrations: [OPENPROJECT] },
      { apiKey: true },
    );

    expect(await capability.contribute(aCapabilityContext())).toEqual({});
  });

  it('offers neither catalog nor tool to a model without tool support', async () => {
    const capability = buildCapability({ integrations: [OPENPROJECT] });

    expect(
      await capability.contribute(aCapabilityContext({ canUseTools: false })),
    ).toEqual({});
  });

  it('offers neither catalog nor tool once every usable integration is active, keeping its hook for a later refresh', async () => {
    const capability = buildCapability({ integrations: [OPENPROJECT] });

    const contribution = await capability.contribute(
      aCapabilityContext({
        thread: aThread({ mcpIntegrationIds: [OPENPROJECT.id] }),
      }),
    );

    expect(contribution).toEqual({ hooks: [createMcpActivationHook] });
  });
});

describe('createMcpActivationHook', () => {
  const callOf = (name: string, isError = false) => ({
    isError,
    toolCall: { id: 'call-1', name, input: {} },
  });

  it('refreshes the run after a successful activate_mcp', async () => {
    const run = { refresh: jest.fn(), capabilityCatalog: () => [] };
    const ctx = callOf(ToolType.ACTIVATE_MCP);

    await createMcpActivationHook(run).afterToolCall!(ctx as never);

    expect(run.refresh).toHaveBeenCalledWith(ctx);
  });

  it.each([
    ['a failed activate_mcp', callOf(ToolType.ACTIVATE_MCP, true)],
    ['another tool', callOf(ToolType.LOAD_TOOLS)],
  ])('does not refresh after %s', async (_label, ctx) => {
    const run = { refresh: jest.fn(), capabilityCatalog: () => [] };

    await createMcpActivationHook(run).afterToolCall!(ctx as never);

    expect(run.refresh).not.toHaveBeenCalled();
  });
});
