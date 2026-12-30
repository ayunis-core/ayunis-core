import { Injectable, Logger } from '@nestjs/common';
import { ListAccessibleEnvironmentsUseCase } from 'src/domain/environments/application/use-cases/list-accessible-environments/list-accessible-environments.use-case';
import { ThreadHasOtherEnvironmentError } from 'src/domain/threads/application/threads.errors';
import { AttachEnvironmentToThreadCommand } from 'src/domain/threads/application/use-cases/attach-environment-to-thread/attach-environment-to-thread.command';
import { AttachEnvironmentToThreadUseCase } from 'src/domain/threads/application/use-cases/attach-environment-to-thread/attach-environment-to-thread.use-case';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import {
  type RequestableEnvironment,
  RequestEnvironmentTool,
} from 'src/domain/tools/domain/tools/request-environment-tool.entity';

/**
 * Runs once the user confirmed the request. Access and online status are
 * checked again, since both may have changed while the call waited, and the
 * environment is attached to the thread before the result is returned, so the
 * run's refresh reads it.
 */
@Injectable()
export class RequestEnvironmentToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(RequestEnvironmentToolHandler.name);

  constructor(
    private readonly listAccessibleEnvironmentsUseCase: ListAccessibleEnvironmentsUseCase,
    private readonly attachEnvironmentToThreadUseCase: AttachEnvironmentToThreadUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: RequestEnvironmentTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log({ name: tool.name, input }, 'execute');
    const requested = this.requestedEnvironment(tool, input);
    await this.assertUsable(tool, requested);
    try {
      await this.attachEnvironmentToThreadUseCase.execute(
        new AttachEnvironmentToThreadCommand(context.threadId, requested.id),
      );
    } catch (error) {
      if (error instanceof ThreadHasOtherEnvironmentError) {
        throw this.refusal(
          tool,
          'This chat already uses another remote environment. A chat can use only one.',
        );
      }
      throw error;
    }
    return `The remote environment "${requested.name}" is now attached to this chat.`;
  }

  private async assertUsable(
    tool: RequestEnvironmentTool,
    { id, name }: RequestableEnvironment,
  ): Promise<void> {
    const accessible = await this.listAccessibleEnvironmentsUseCase.execute();
    const environment = accessible.find(
      (candidate) => candidate.environment.id === id,
    );
    if (!environment) {
      throw this.refusal(
        tool,
        `The remote environment "${name}" is not available to the user.`,
      );
    }
    if (!environment.online) {
      throw this.refusal(
        tool,
        `The remote environment "${name}" is offline, so it cannot be used now.`,
      );
    }
  }

  private requestedEnvironment(
    tool: RequestEnvironmentTool,
    input: Record<string, unknown>,
  ): RequestableEnvironment {
    try {
      return tool.environmentFor(tool.validateParams(input));
    } catch (error) {
      throw this.refusal(
        tool,
        error instanceof Error ? error.message : 'Invalid parameters',
      );
    }
  }

  private refusal(
    tool: RequestEnvironmentTool,
    message: string,
  ): ToolExecutionFailedError {
    return new ToolExecutionFailedError({
      toolName: tool.name,
      message,
      exposeToLLM: true,
    });
  }
}
