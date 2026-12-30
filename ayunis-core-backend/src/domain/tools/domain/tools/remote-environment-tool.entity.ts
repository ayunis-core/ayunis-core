import type { UUID } from 'crypto';
import { createAjv } from 'src/common/validators/ajv.factory';
import { formatAjvErrors } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

/** Prefixes the runner's tool names; a chat uses at most one environment. */
export const REMOTE_ENVIRONMENT_TOOL_PREFIX = 'environment__';

export function remoteEnvironmentToolName(originalName: string): string {
  return `${REMOTE_ENVIRONMENT_TOOL_PREFIX}${originalName}`;
}

export interface RemoteEnvironmentToolDefinition {
  readonly environmentId: UUID;
  readonly environmentName: string;
  /** The name the runner lists the tool under. */
  readonly originalName: string;
  readonly description?: string;
  readonly inputSchema: Record<string, unknown>;
  /** The organization's admins want every call confirmed by the user. */
  readonly requiresConfirmation?: boolean;
}

/**
 * A tool of the remote environment attached to a chat, as its runner lists
 * it over MCP. It runs on the organization's own systems, so its results may
 * hold personal data.
 */
export class RemoteEnvironmentTool extends Tool {
  readonly environmentId: UUID;
  readonly environmentName: string;
  readonly originalName: string;
  readonly requiresConfirmation: boolean;

  constructor(definition: RemoteEnvironmentToolDefinition) {
    super({
      name: remoteEnvironmentToolName(definition.originalName),
      description:
        `Use the "${definition.originalName}" tool of the remote environment "${definition.environmentName}".\n${definition.description ?? ''}`.trim(),
      parameters: definition.inputSchema,
      type: ToolType.REMOTE_ENVIRONMENT_TOOL,
    });
    this.environmentId = definition.environmentId;
    this.environmentName = definition.environmentName;
    this.originalName = definition.originalName;
    this.requiresConfirmation = definition.requiresConfirmation ?? false;
  }

  // The runner validates its own inputs; this only gives the model a
  // readable error before the call leaves Core.
  validateParams(params: Record<string, unknown>): Record<string, unknown> {
    const ajv = createAjv({ allErrors: true });
    let validate: ReturnType<typeof ajv.compile>;
    try {
      validate = ajv.compile(this.parameters);
    } catch {
      return params;
    }
    if (!validate(params)) {
      throw new Error(formatAjvErrors(validate.errors ?? []));
    }
    return params;
  }

  get returnsPii(): boolean {
    return true;
  }
}
