import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { SetUserInstructionsTool } from 'src/domain/tools/domain/tools/set-user-instructions-tool.entity';
import { UpsertUserSystemPromptUseCase } from 'src/domain/chat-settings/application/use-cases/upsert-user-system-prompt/upsert-user-system-prompt.use-case';
import { UpsertUserSystemPromptCommand } from 'src/domain/chat-settings/application/use-cases/upsert-user-system-prompt/upsert-user-system-prompt.command';

@Injectable()
export class SetUserInstructionsToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(SetUserInstructionsToolHandler.name);

  constructor(
    private readonly upsertUserSystemPromptUseCase: UpsertUserSystemPromptUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: SetUserInstructionsTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input } = params;
    const { instructions } = this.validateInput(tool, input);
    this.logger.log(
      { name: tool.name, length: instructions.length },
      'execute',
    );
    await this.upsertUserSystemPromptUseCase.execute(
      new UpsertUserSystemPromptCommand(instructions.trim()),
    );
    return "Saved the user's personal instructions.";
  }

  // A schema violation must reach the model so it can correct the call;
  // ExecuteToolUseCase hides raw errors from it.
  private validateInput(
    tool: SetUserInstructionsTool,
    input: Record<string, unknown>,
  ): ReturnType<SetUserInstructionsTool['validateParams']> {
    try {
      return tool.validateParams(input);
    } catch (error) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Invalid input',
        exposeToLLM: true,
      });
    }
  }
}
