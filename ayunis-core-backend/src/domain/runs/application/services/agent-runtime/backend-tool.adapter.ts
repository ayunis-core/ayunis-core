import { MCP_CONNECTION_UNAVAILABLE_MESSAGE } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import { mcpIntegrationWarning } from 'src/domain/runs/application/util/mcp-integration-warning.util';
import { MCP_INTEGRATION_WARNING_EVENT } from 'src/domain/runs/domain/run-integration-warning';
import type {
  JsonSchema,
  Tool as RuntimeTool,
  ToolExecutionContext as RuntimeToolContext,
  ToolExecutionResult as RuntimeToolResult,
} from '@ayunis/agent-runtime';
import { AgentRuntimeError, RunAbortedError } from '@ayunis/agent-runtime';
import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';
import { ExecuteToolUseCase } from 'src/domain/tools/application/use-cases/execute-tool/execute-tool.use-case';
import { ExecuteToolCommand } from 'src/domain/tools/application/use-cases/execute-tool/execute-tool.command';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import { isCreditExhaustion } from 'src/iam/quotas/application/quotas.errors';
import { AnonymizeTextForThreadUseCase } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.use-case';
import { AnonymizeTextForThreadCommand } from 'src/domain/thread-pii-masks/application/use-cases/anonymize-text-for-thread/anonymize-text-for-thread.command';
import { ThreadPiiMaskThreadMissingError } from 'src/domain/thread-pii-masks/application/thread-pii-masks.errors';
import { THREAD_PII_MASKS_EVENT } from 'src/domain/runs/application/util/agent-runtime/masks-event.util';
import { stripDisallowedNulls } from 'src/common/util/strip-disallowed-nulls';
import {
  addToolResultTruncationNotice,
  truncateAnonymousToolResult,
} from 'src/domain/runs/application/util/limit-tool-result.util';
import { serializeRuntimeAnonymizationError } from './runtime-model-error.mapper';
import {
  isAcknowledgementOnlyTool,
  isExternallyHandledTool,
  isHybridArtifactTool,
  requiresExclusiveExecution,
} from './runtime-tool.policy';

const DISPLAY_ACK = 'Tool has been displayed successfully';

interface ToolExecutionOutcome {
  result: string;
  succeeded: boolean;
}

/**
 * Adapts backend catalog tools to the runtime's optional-execute contract.
 * Backend and hybrid tools delegate through `ExecuteToolUseCase`, charts and
 * maps acknowledge without side effects, and externally handled widgets omit
 * `execute` so the current run terminates after their tool phase. Tools that
 * need approval end the run before their turn's calls run, once their input
 * is valid. The runtime runs a turn's calls concurrently unless a tool is
 * marked exclusive.
 *
 * In anonymous threads, PII-returning tool output is redacted before the mask
 * dictionary and result are streamed to the client.
 */
@Injectable()
export class BackendToolAdapter {
  constructor(
    private readonly executeToolUseCase: ExecuteToolUseCase,
    private readonly anonymizeTextForThreadUseCase: AnonymizeTextForThreadUseCase,
  ) {}

  toRuntimeTools(
    tools: BackendTool[],
    toolsNeedingApproval: ReadonlySet<string> = new Set(),
  ): RuntimeTool[] {
    return tools.map((tool) =>
      this.toRuntimeTool(tool, toolsNeedingApproval.has(tool.name)),
    );
  }

  private toRuntimeTool(
    tool: BackendTool,
    needsApproval: boolean,
  ): RuntimeTool {
    const schema = {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters as unknown as JsonSchema,
    };
    if (isAcknowledgementOnlyTool(tool)) {
      return {
        ...schema,
        validateInput: this.buildInputValidator(tool),
        execute: () => ({ result: DISPLAY_ACK, isError: false }),
      };
    }
    if (isExternallyHandledTool(tool)) {
      return { ...schema, validateInput: this.buildInputValidator(tool) };
    }
    return {
      ...schema,
      exclusive: requiresExclusiveExecution(tool),
      ...(needsApproval && {
        needsApproval,
        validateInput: this.buildInputValidator(tool),
      }),
      execute: (input, ctx) =>
        this.execute(tool, input, ctx, isHybridArtifactTool(tool)),
    };
  }

  private buildInputValidator(
    tool: BackendTool,
  ): (input: Record<string, unknown>) => void {
    return (input): void => {
      try {
        tool.validateParams(stripDisallowedNulls(input, tool.parameters));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Invalid parameters';
        throw new Error(
          `The tool didn't provide any result due to the following error in tool usage: ${message}`,
          { cause: error },
        );
      }
    };
  }

  private async execute(
    tool: BackendTool,
    input: Record<string, unknown>,
    ctx: RuntimeToolContext,
    returnDisplayAcknowledgement: boolean,
  ): Promise<RuntimeToolResult> {
    const context = {
      orgId: ctx.context.get<UUID>('orgId')!,
      threadId: ctx.context.get<UUID>('threadId')!,
      isAnonymous: ctx.context.get<boolean>('isAnonymous') ?? false,
      signal: ctx.signal,
    };
    const outcome = await this.runTool(tool, input, context, ctx);
    let result = outcome.result;
    if (context.isAnonymous && tool.returnsPii) {
      const limited = truncateAnonymousToolResult(result);
      result = await this.redact(limited.result, context, ctx);
      if (limited.truncated) {
        result = addToolResultTruncationNotice(result);
      }
    }
    return {
      result:
        returnDisplayAcknowledgement && outcome.succeeded
          ? DISPLAY_ACK
          : result,
      isError: !outcome.succeeded,
    };
  }

  private async redact(
    result: string,
    context: { orgId: UUID; threadId: UUID },
    ctx: RuntimeToolContext,
  ): Promise<string> {
    const anonymized = await this.anonymizeTextForThreadUseCase
      .execute(
        new AnonymizeTextForThreadCommand(
          result,
          context.orgId,
          context.threadId,
          { source: 'tool_result' },
        ),
      )
      .catch((error: unknown) => {
        if (error instanceof ThreadPiiMaskThreadMissingError) {
          throw new RunAbortedError(
            'Run aborted because the thread no longer exists',
          );
        }
        // Classified failures must cross the runtime boundary in `details` —
        // `cause` is process-local and the event stream only serializes details
        // — so mapRunError can rebuild safe AppSignal grouping information.
        const details = serializeRuntimeAnonymizationError(error);
        throw new AgentRuntimeError(
          'ANONYMIZATION_UNAVAILABLE',
          'Anonymization is currently unavailable',
          {
            cause: error,
            ...(details && { details }),
          },
        );
      });
    ctx.emit({ name: THREAD_PII_MASKS_EVENT, data: anonymized.masks });
    return anonymized.anonymizedText;
  }

  private async runTool(
    tool: BackendTool,
    input: Record<string, unknown>,
    context: ExecuteToolCommand['context'],
    runtime: RuntimeToolContext,
  ): Promise<ToolExecutionOutcome> {
    try {
      const result = await this.executeToolUseCase.execute(
        new ExecuteToolCommand(tool, input, context),
      );
      return { result, succeeded: true };
    } catch (error) {
      // The runtime reports a call as aborted only when it rejects with the
      // cancellation itself; handlers wrap it like any other failure.
      context.signal?.throwIfAborted();
      if (error instanceof ApplicationError && isCreditExhaustion(error)) {
        throw creditRefusal(error, runtime.toolCallId);
      }
      const warning = mcpIntegrationWarning(error, tool);
      if (warning) {
        runtime.emit({ name: MCP_INTEGRATION_WARNING_EVENT, data: warning });
        return {
          result: MCP_CONNECTION_UNAVAILABLE_MESSAGE,
          succeeded: false,
        };
      }
      if (error instanceof ToolExecutionFailedError && error.exposeToLLM) {
        return {
          result: `The tool didn't provide any result due to the following error in tool usage: ${error.message}`,
          succeeded: false,
        };
      }
      return {
        result: `The tool didn't provide any result due to an unknown error`,
        succeeded: false,
      };
    }
  }
}

/**
 * A tool's paid call refused for credits ends the run with the credit error,
 * like a refused model call. The tool call ID marks the refusal as coming
 * from a tool phase, which always follows a completed model turn.
 */
function creditRefusal(
  error: ApplicationError,
  toolCallId: string,
): AgentRuntimeError {
  return new AgentRuntimeError(error.code, error.message, {
    details: { ...error.metadata, toolCallId },
    cause: error,
  });
}
