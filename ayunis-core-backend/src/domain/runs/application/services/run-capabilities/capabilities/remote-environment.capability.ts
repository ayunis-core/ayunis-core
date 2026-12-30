import type { Hook } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlag } from 'src/config/feature-flag';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import type { Environment } from 'src/domain/environments/domain/environment.entity';
import { GetEnvironmentToolsQuery } from 'src/domain/environments/application/use-cases/get-environment-tools/get-environment-tools.query';
import { GetEnvironmentToolsUseCase } from 'src/domain/environments/application/use-cases/get-environment-tools/get-environment-tools.use-case';
import { ListAccessibleEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-accessible-environments/list-accessible-environments.use-case';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import {
  RemoteEnvironmentTool,
  remoteEnvironmentToolName,
} from 'src/domain/tools/domain/tools/remote-environment-tool.entity';
import { requestableEnvironmentKey } from 'src/domain/tools/domain/tools/request-environment-tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import { escapeXml } from 'src/domain/runs/application/util/xml-escape.util';
import {
  renderRemoteEnvironment,
  renderRemoteEnvironmentOffline,
} from 'src/domain/runs/application/util/run-capabilities/capabilities/remote-environment-prompt.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
  type RunProfileHandle,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/**
 * The organization's remote environments in a chat. While the chat has none,
 * the `<available_environments>` catalog lists those the user may use that
 * are online, with `request_environment`, whose every call waits for the
 * user's confirmation. Once one is attached, the run gets its tools, its
 * instructions and its skills. Access is read again on every assembly; when
 * the user lost access to the attached environment, or it is offline, the
 * model is told so instead.
 *
 * Its hook exists whenever the feature is on, because hooks are created only
 * once per run and a refresh can list an environment again.
 */
@Injectable()
export class RemoteEnvironmentCapability implements RunCapability {
  readonly id = 'remote_environment';
  readonly description =
    'Requesting the remote environments of the organization.';

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    private readonly listAccessibleEnvironmentsUseCase: ListAccessibleEnvironmentsUseCase,
    private readonly getEnvironmentToolsUseCase: GetEnvironmentToolsUseCase,
    private readonly contextService: ContextService,
  ) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    if (!getUserContext(this.contextService)) return {};
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(context.orgId),
    );
    if (!flags[FeatureFlag.RemoteEnvironments].enabled) return {};
    const hooks = [createRemoteEnvironmentHook];
    const attachedId = context.thread.environmentId;
    if (attachedId) return { ...(await this.attached(attachedId)), hooks };
    const accessible = await this.listAccessibleEnvironmentsUseCase.execute();
    const catalog = accessible
      .filter(({ online }) => online)
      .sort((a, b) => a.environment.name.localeCompare(b.environment.name));
    if (catalog.length === 0) return { hooks };
    const tools = await assembleTools(
      this.assembleToolUseCase,
      [ToolType.REQUEST_ENVIRONMENT],
      new Map<string, UUID>(
        catalog.map(({ environment }) => [keyOf(environment), environment.id]),
      ),
    );
    return {
      tools,
      sections: [{ slot: PromptSlot.TOOL_USAGE, content: render(catalog) }],
      hooks,
    };
  }

  private async attached(
    environmentId: UUID,
  ): Promise<Omit<CapabilityContribution, 'hooks'>> {
    const result = await this.getEnvironmentToolsUseCase.execute(
      new GetEnvironmentToolsQuery(environmentId),
    );
    if (result.status === 'not_accessible') {
      return { sections: [UNAVAILABLE_NOTICE] };
    }
    const { environment } = result;
    if (result.status === 'offline') {
      return {
        sections: [
          {
            slot: PromptSlot.TOOL_USAGE,
            content: renderRemoteEnvironmentOffline(environment),
          },
        ],
      };
    }
    const tools = result.tools.map(
      (tool) =>
        new RemoteEnvironmentTool({
          environmentId: environment.id,
          environmentName: environment.name,
          originalName: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          requiresConfirmation: environment.confirmations.requiresConfirmation(
            tool.name,
          ),
        }),
    );
    const read = result.tools.some(({ name }) => name === READ_TOOL)
      ? remoteEnvironmentToolName(READ_TOOL)
      : undefined;
    return {
      tools,
      sections: [
        {
          slot: PromptSlot.RESOURCES,
          content: renderRemoteEnvironment(environment, read),
        },
      ],
    };
  }
}

/** The runner's file reading tool, which skills are read with. */
const READ_TOOL = 'read';

/**
 * Refreshes a run that starts with the user's decision on
 * `request_environment`. Every call waits for confirmation, so the handler
 * only ever runs when the decision is posted, after the run was assembled
 * and before its first model call; the refresh reads the environment it may
 * have attached.
 */
export function createRemoteEnvironmentHook(run: RunProfileHandle): Hook {
  const requestEnvironment = ToolType.REQUEST_ENVIRONMENT as string;
  return {
    name: 'ayunis-remote-environment',
    inheritToChildRuns: false,
    runStart: async (ctx) => {
      const last = ctx.messages.at(-1);
      const decided =
        last?.role === 'tool_result' &&
        last.content.some(
          (part) =>
            part.type === 'tool_result' && part.toolName === requestEnvironment,
        );
      if (decided) await run.refresh(ctx);
    },
  };
}

const UNAVAILABLE_NOTICE = {
  slot: PromptSlot.TOOL_USAGE,
  content: `<remote_environment_unavailable>
The remote environment this chat used is no longer available to the user, so you cannot use it. If the user asks for it, tell them it is no longer available to them.
</remote_environment_unavailable>`,
};

function keyOf(environment: Environment): string {
  return requestableEnvironmentKey(environment.name, environment.id);
}

function render(catalog: readonly EnvironmentWithStatus[]): string {
  const environments = catalog
    .map(({ environment }) => {
      const name = escapeXml(keyOf(environment));
      const description = environment.effectiveDescription();
      return description
        ? `  <environment name="${name}">${escapeXml(description)}</environment>`
        : `  <environment name="${name}" />`;
    })
    .join('\n');
  return `<available_environments>
These remote environments of the organization hold files, commands and tools on the organization's own systems. This chat can use one of them once the user allows it. When a request needs one, call request_environment with its name exactly as listed; the user then confirms or declines. Request an environment only when the request needs it.

${environments}
</available_environments>`;
}
