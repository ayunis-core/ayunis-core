import type { Hook } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { getUserContext } from 'src/common/context/required-context';
import { ContextService } from 'src/common/context/services/context.service';
import { ListAvailableMcpIntegrationsUseCase } from 'src/domain/mcp/application/use-cases/list-available-mcp-integrations/list-available-mcp-integrations.use-case';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import { escapeXml } from 'src/domain/runs/application/util/xml-escape.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
  type RunProfileHandle,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

const ID_SUFFIX_LENGTH = 8;

/**
 * Lets the model activate the organization's integrations the user can use
 * and the chat does not have yet: the `<available_integrations>` catalog,
 * listed by name only, and `activate_mcp`. Activating attaches them to the
 * thread, so `McpCapability`, which comes after this one, offers their tools
 * once the activation hook has refreshed the run.
 *
 * Its hook exists even while the catalog is empty, because hooks are created
 * only once per run and a refresh can list an integration again.
 */
@Injectable()
export class McpActivationCapability implements RunCapability {
  readonly id = 'mcp_activation';
  readonly description = 'Activating the integrations of the organization.';

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly listAvailableMcpIntegrationsUseCase: ListAvailableMcpIntegrationsUseCase,
    private readonly contextService: ContextService,
  ) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    if (!getUserContext(this.contextService)) return {};
    const hooks = [createMcpActivationHook];
    const catalog = await this.catalog(context.thread);
    if (catalog.size === 0) return { hooks };
    const tools = await assembleTools(
      this.assembleToolUseCase,
      [ToolType.ACTIVATE_MCP],
      catalog,
    );
    return {
      tools,
      sections: [{ slot: PromptSlot.TOOL_USAGE, content: render(catalog) }],
      hooks,
    };
  }

  /** Catalog key → integration id, ordered by name and then id. */
  private async catalog(thread: Thread): Promise<Map<string, UUID>> {
    const active = new Set(thread.mcpIntegrationIds);
    const integrations = (
      await this.listAvailableMcpIntegrationsUseCase.execute()
    )
      .filter(
        ({ integration, userAuthorized }) =>
          userAuthorized && !active.has(integration.id),
      )
      .map(({ integration: { id, name } }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    return new Map(
      integrations.map(({ id, name }) => [keyOf(name, id, integrations), id]),
    );
  }
}

function keyOf(
  name: string,
  id: UUID,
  catalog: readonly { name: string }[],
): string {
  const shared = catalog.filter((entry) => entry.name === name).length > 1;
  return shared ? `${name} (${id.slice(0, ID_SUFFIX_LENGTH)})` : name;
}

/**
 * Refreshes the run after a successful `activate_mcp`, whose handler has
 * attached the integrations to the thread, so their tools are offered on the
 * next model call.
 */
export function createMcpActivationHook(run: RunProfileHandle): Hook {
  const activateMcp = ToolType.ACTIVATE_MCP as string;
  return {
    name: 'ayunis-mcp-activation',
    inheritToChildRuns: false,
    afterToolCall: async (ctx) => {
      if (ctx.isError || ctx.toolCall.name !== activateMcp) return;
      await run.refresh(ctx);
    },
  };
}

function render(catalog: ReadonlyMap<string, UUID>): string {
  const integrations = [...catalog.keys()]
    .map((key) => `  <integration>${escapeXml(key)}</integration>`)
    .join('\n');
  return `<available_integrations>
These integrations of the organization are not active in this chat yet. When a request needs one of them, call activate_mcp with its name first. Its tools become available once activate_mcp has returned, so call them in a later turn, not next to activate_mcp. They then stay available for the rest of this chat. Activate only the integrations the request needs.

${integrations}
</available_integrations>`;
}
