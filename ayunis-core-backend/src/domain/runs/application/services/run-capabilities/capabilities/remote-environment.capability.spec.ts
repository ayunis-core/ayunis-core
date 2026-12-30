import type { EnvironmentManifest } from '@ayunis/environment-protocol';
import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { SystemRole } from 'src/common/context/system-role.enum';
import type { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlag } from 'src/config/feature-flag';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { RequestEnvironmentTool } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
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
  createRemoteEnvironmentHook,
  RemoteEnvironmentCapability,
} from './remote-environment.capability';

const manifest = (instructions: string | null = null): EnvironmentManifest => ({
  capabilities: { files: 'read-only', shell: false },
  tools: [{ name: 'read' }],
  instructions,
  skills: [],
  invalidItems: [],
});

const environment = (
  id: string,
  name: string,
  description: string | null,
  instructions: string | null = null,
) =>
  new Environment({
    id: id as UUID,
    orgId: TEST_ORG_ID,
    name,
    description,
    manifest: manifest(instructions),
  });

const RATSPROTOKOLLE = environment(
  'aaaaaaaa-0000-4000-8000-000000000001',
  'Ratsprotokolle',
  null,
  '# Ratsprotokolle\n\nProtokolle des Gemeinderats seit 2010.',
);
const BAUAKTEN = environment(
  'bbbbbbbb-0000-4000-8000-000000000002',
  'Bauakten',
  'Bauanträge & Genehmigungen',
);
const ARCHIV = environment(
  'cccccccc-0000-4000-8000-000000000003',
  'Archiv',
  'Altakten',
);

interface Setup {
  /** The environments the user may use, with their online status. */
  accessible?: EnvironmentWithStatus[];
  flagOn?: boolean;
  apiKey?: boolean;
}

function buildCapability({
  accessible = [],
  flagOn = true,
  apiKey = false,
}: Setup) {
  const values: Record<string, unknown> = apiKey
    ? { orgId: TEST_ORG_ID, apiKeyId: '66666666-6666-4666-8666-666666666666' }
    : {
        userId: TEST_USER_ID,
        orgId: TEST_ORG_ID,
        role: UserRole.USER,
        systemRole: SystemRole.CUSTOMER,
      };
  return new RemoteEnvironmentCapability(
    createAssembleToolUseCase(),
    createResolveFeatureFlagsUseCase({
      [TEST_ORG_ID]: flagOn ? [FeatureFlag.RemoteEnvironments] : [],
    }),
    { execute: () => Promise.resolve(accessible) } as never,
    { get: (key: string) => values[key] } as unknown as ContextService,
  );
}

const online = (env: Environment) => ({ environment: env, online: true });
const offline = (env: Environment) => ({ environment: env, online: false });
const catalogIn = (contribution: Parameters<typeof sectionsIn>[0]) =>
  sectionsIn(contribution, PromptSlot.TOOL_USAGE).join('\n');

function requestTool(contribution: { tools?: readonly unknown[] }) {
  const [tool] = contribution.tools ?? [];
  expect(tool).toBeInstanceOf(RequestEnvironmentTool);
  return tool as RequestEnvironmentTool;
}

describe('RemoteEnvironmentCapability', () => {
  it('offers the online environments the user may use, by name and description, and never an offline one', async () => {
    const capability = buildCapability({
      accessible: [online(RATSPROTOKOLLE), offline(ARCHIV), online(BAUAKTEN)],
    });

    const contribution = await capability.contribute(aCapabilityContext());

    expect(toolNames(contribution)).toEqual([ToolType.REQUEST_ENVIRONMENT]);
    expect([...requestTool(contribution).environmentIdsByKey]).toEqual([
      ['Bauakten (bbbbbbbb)', BAUAKTEN.id],
      ['Ratsprotokolle (aaaaaaaa)', RATSPROTOKOLLE.id],
    ]);
    const catalog = catalogIn(contribution);
    expect(catalog).toContain(
      '<environment name="Bauakten (bbbbbbbb)">Bauanträge &amp; Genehmigungen</environment>',
    );
    expect(catalog).toContain(
      '<environment name="Ratsprotokolle (aaaaaaaa)">Protokolle des Gemeinderats seit 2010.</environment>',
    );
    expect(catalog).toContain('call request_environment');
    expect(catalog).not.toContain('Archiv');
  });

  it('offers neither catalog nor tool when the user may use no online environment, keeping its hook for a later refresh', async () => {
    const capability = buildCapability({ accessible: [offline(ARCHIV)] });

    expect(await capability.contribute(aCapabilityContext())).toEqual({
      hooks: [createRemoteEnvironmentHook],
    });
  });

  it('offers no catalog once the chat uses an environment the user still may use', async () => {
    const capability = buildCapability({
      accessible: [online(RATSPROTOKOLLE), online(BAUAKTEN)],
    });

    const contribution = await capability.contribute(
      aCapabilityContext({
        thread: aThread({ environmentId: RATSPROTOKOLLE.id }),
      }),
    );

    expect(contribution).toEqual({ hooks: [createRemoteEnvironmentHook] });
  });

  it('tells the model when the user lost access to the environment the chat uses, offering no other', async () => {
    const capability = buildCapability({ accessible: [online(BAUAKTEN)] });

    const contribution = await capability.contribute(
      aCapabilityContext({
        thread: aThread({ environmentId: RATSPROTOKOLLE.id }),
      }),
    );

    expect(toolNames(contribution)).toEqual([]);
    expect(catalogIn(contribution)).toContain(
      '<remote_environment_unavailable>',
    );
    expect(catalogIn(contribution)).not.toContain('Bauakten');
  });

  it.each([
    ['the feature is off for the organization', { flagOn: false }, {}],
    ['the run belongs to an API key', { apiKey: true }, {}],
    ['the model cannot use tools', {}, { canUseTools: false }],
  ])('contributes nothing when %s', async (_label, setup, context) => {
    const capability = buildCapability({
      accessible: [online(RATSPROTOKOLLE)],
      ...setup,
    });

    expect(
      await capability.contribute(aCapabilityContext(context as never)),
    ).toEqual({});
  });
});

describe('createRemoteEnvironmentHook', () => {
  const startingWith = (message: unknown) => ({
    messages: [
      {
        role: 'user',
        content: [{ type: 'text', text: 'Ratsbeschluss 2024?' }],
      },
      message,
    ],
  });
  const resultOf = (toolName: string) => ({
    role: 'tool_result',
    content: [
      { type: 'tool_result', toolCallId: 'call-1', toolName, result: 'ok' },
    ],
  });

  // The decision is posted after the run was assembled, so without the
  // refresh the run would go on without the environment it just attached.
  it('refreshes a run that starts with the decision on request_environment', async () => {
    const run = { refresh: jest.fn(), capabilityCatalog: () => [] };
    const ctx = startingWith(resultOf(ToolType.REQUEST_ENVIRONMENT));

    await createRemoteEnvironmentHook(run).runStart!(ctx as never);

    expect(run.refresh).toHaveBeenCalledWith(ctx);
  });

  it.each([
    ['the decision on another tool', resultOf(ToolType.ACTIVATE_MCP)],
    [
      'a user message',
      { role: 'user', content: [{ type: 'text', text: 'Danke' }] },
    ],
  ])('does not refresh a run that starts with %s', async (_label, message) => {
    const run = { refresh: jest.fn(), capabilityCatalog: () => [] };

    await createRemoteEnvironmentHook(run).runStart!(
      startingWith(message) as never,
    );

    expect(run.refresh).not.toHaveBeenCalled();
  });
});
