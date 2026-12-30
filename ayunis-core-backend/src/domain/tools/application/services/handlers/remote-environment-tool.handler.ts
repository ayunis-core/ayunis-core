import { Injectable, Logger } from '@nestjs/common';
import {
  EnvironmentConnectionLostError,
  EnvironmentError,
  EnvironmentNotAccessibleError,
  EnvironmentOfflineError,
  EnvironmentToolFailedError,
  EnvironmentToolTimeoutError,
} from 'src/domain/environments/application/environments.errors';
import { CallEnvironmentToolCommand } from 'src/domain/environments/application/use-cases/call-environment-tool/call-environment-tool.command';
import { CallEnvironmentToolUseCase } from 'src/domain/environments/application/use-cases/call-environment-tool/call-environment-tool.use-case';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { RemoteEnvironmentTool } from 'src/domain/tools/domain/tools/remote-environment-tool.entity';

/**
 * Runs a tool of the chat's remote environment on its runner. What the
 * environment refuses or why it could not be reached goes back to the model
 * as a tool error, so the chat shows the call as failed.
 */
@Injectable()
export class RemoteEnvironmentToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(RemoteEnvironmentToolHandler.name);

  constructor(
    private readonly callEnvironmentToolUseCase: CallEnvironmentToolUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: RemoteEnvironmentTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log({ name: tool.name }, 'execute');
    const args = this.validated(tool, input);
    const result = await this.callEnvironmentToolUseCase
      .execute(
        new CallEnvironmentToolCommand(
          tool.environmentId,
          tool.originalName,
          args,
          context.signal,
        ),
      )
      .catch((error: unknown) => {
        context.signal?.throwIfAborted();
        throw failure(tool, error);
      });
    if (result.isError) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: result.text,
        exposeToLLM: true,
      });
    }
    return result.text;
  }

  private validated(
    tool: RemoteEnvironmentTool,
    input: Record<string, unknown>,
  ): Record<string, unknown> {
    try {
      return tool.validateParams(input);
    } catch (error) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Invalid parameters',
        exposeToLLM: true,
      });
    }
  }
}

function failure(tool: RemoteEnvironmentTool, error: unknown): unknown {
  const message = failureMessage(tool.environmentName, error);
  if (!message || !(error instanceof EnvironmentError)) return error;
  return new ToolExecutionFailedError({
    toolName: tool.name,
    message,
    exposeToLLM: true,
    reasonCode: error.code,
  });
}

function failureMessage(name: string, error: unknown): string | undefined {
  if (error instanceof EnvironmentNotAccessibleError) {
    return `The remote environment "${name}" is no longer available to the user, so its tools can't be used.`;
  }
  if (error instanceof EnvironmentOfflineError) {
    return `The remote environment "${name}" is offline, so the call could not run. It can be used again once it is back online.`;
  }
  if (error instanceof EnvironmentConnectionLostError) {
    return `The connection to the remote environment "${name}" was lost during the call, so it failed. Whether it changed anything is unknown.`;
  }
  if (error instanceof EnvironmentToolTimeoutError) {
    return `The call to the remote environment "${name}" was stopped because it reported no progress for 60 seconds or ran longer than an hour.`;
  }
  if (error instanceof EnvironmentToolFailedError) {
    return `The remote environment "${name}" could not complete the call: ${error.message}`;
  }
  return undefined;
}
