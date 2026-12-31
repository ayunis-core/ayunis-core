import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import type { ToolUseMessageContent } from 'src/domain/messages/domain/message-contents/tool-use.message-content.entity';
import { AllowMcpToolUseCase } from 'src/domain/mcp/application/use-cases/allow-mcp-tool/allow-mcp-tool.use-case';
import { AllowMcpToolCommand } from 'src/domain/mcp/application/use-cases/allow-mcp-tool/allow-mcp-tool.command';
import {
  McpIntegrationAccessDeniedError,
  McpIntegrationNotFoundError,
} from 'src/domain/mcp/application/mcp.errors';
import type { RunToolDecisionsInput } from 'src/domain/runs/domain/run-input.entity';
import { callsToAlwaysAllow } from 'src/domain/runs/domain/tool-call-confirmation';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import { parseMcpCanonicalName } from 'src/domain/tools/domain/value-objects/mcp-canonical-name';

@Injectable()
export class ToolCallConfirmationService {
  private readonly logger = new Logger(ToolCallConfirmationService.name);

  constructor(private readonly allowMcpToolUseCase: AllowMcpToolUseCase) {}

  async saveAlwaysAllowedTools(
    thread: Thread,
    input: RunToolDecisionsInput,
  ): Promise<void> {
    for (const call of callsToAlwaysAllow(thread, input)) {
      await this.allowTool(call);
    }
  }

  private async allowTool(call: ToolUseMessageContent): Promise<void> {
    const integrationId = call.integration?.id;
    const toolName =
      integrationId && parseMcpCanonicalName('tool', call.name, integrationId);
    if (!integrationId || !toolName) {
      this.logger.warn(
        { toolCallId: call.id, toolName: call.name },
        'Cannot always allow a call that is no MCP tool call',
      );
      return;
    }
    try {
      await this.allowMcpToolUseCase.execute(
        new AllowMcpToolCommand(integrationId as UUID, toolName),
      );
    } catch (error) {
      // The call itself then settles as "tool not found".
      if (
        error instanceof McpIntegrationNotFoundError ||
        error instanceof McpIntegrationAccessDeniedError
      ) {
        this.logger.warn(
          { toolCallId: call.id, integrationId },
          'Integration of an always-allowed tool is unavailable',
        );
        return;
      }
      throw error;
    }
  }
}
