import { McpRuntimeConnectionError } from 'src/domain/mcp/application/mcp-runtime-connection.error';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { Injectable, Logger } from '@nestjs/common';
import { ExecuteMcpToolUseCase } from 'src/domain/mcp/application/use-cases/execute-mcp-tool/execute-mcp-tool.use-case';
import { McpIntegrationTool } from 'src/domain/tools/domain/tools/mcp-integration-tool.entity';
import { ExecuteMcpToolCommand } from 'src/domain/mcp/application/use-cases/execute-mcp-tool/execute-mcp-tool.command';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import { McpFileHandoverService } from 'src/domain/tools/application/services/mcp-file-handover.service';
import {
  type McpFileBlob,
  McpFileImportService,
} from 'src/domain/tools/application/services/mcp-file-import.service';

interface BlobResourceBlock {
  type: 'resource';
  resource: { blob: string; mimeType?: unknown; uri?: unknown };
}

@Injectable()
export class McpIntegrationToolHandler implements ToolExecutionHandler {
  private readonly logger = new Logger(McpIntegrationToolHandler.name);

  constructor(
    private readonly executeMcpToolUseCase: ExecuteMcpToolUseCase,
    private readonly mcpFileHandoverService: McpFileHandoverService,
    private readonly mcpFileImportService: McpFileImportService,
  ) {}

  async execute(params: {
    tool: McpIntegrationTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log({ name: tool.name, input: input }, 'execute');
    try {
      const validatedInput = tool.validateParams(input);
      // Signed download URLs live only in the arguments sent to the server;
      // `input` is what the run persists, streams and logs.
      const handover = await this.mcpFileHandoverService.handOver(
        tool,
        validatedInput,
        context,
      );
      const result = await this.executeMcpToolUseCase.execute(
        new ExecuteMcpToolCommand(
          tool.integrationId,
          tool.originalName,
          handover.arguments,
          context.signal,
        ),
      );
      if (result.connectionFailure)
        throw new McpRuntimeConnectionError(result.connectionFailure);
      const content = await this.importFiles(result.content, context);
      return this.mcpFileHandoverService.redact(
        JSON.stringify(content),
        handover.files,
      );
    } catch (error) {
      context.signal?.throwIfAborted();
      if (error instanceof ApplicationError) throw error;
      this.logger.error({ err: error }, 'error');
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message:
          error instanceof Error
            ? error.message
            : 'Unexpected error occurred while executing MCP tool',
        exposeToLLM: true,
      });
    }
  }

  // Files reach the model as thread sources, never as base64: each embedded
  // file becomes a text block with its import line. Imported one after
  // another, so the thread's source cap counts the files before it.
  private async importFiles(
    content: unknown,
    context: ToolExecutionContext,
  ): Promise<unknown> {
    if (!Array.isArray(content) || !content.some(isBlobResourceBlock)) {
      return content;
    }
    const blocks: unknown[] = [];
    let position = 0;
    for (const block of content) {
      if (!isBlobResourceBlock(block)) {
        blocks.push(block);
        continue;
      }
      context.signal?.throwIfAborted();
      position += 1;
      const text = await this.mcpFileImportService.import(
        toFileBlob(block),
        position,
        context.threadId,
      );
      blocks.push({ type: 'text', text });
    }
    return blocks;
  }
}

function isBlobResourceBlock(block: unknown): block is BlobResourceBlock {
  if (typeof block !== 'object' || block === null) return false;
  const { type, resource } = block as { type?: unknown; resource?: unknown };
  return (
    type === 'resource' &&
    typeof resource === 'object' &&
    resource !== null &&
    typeof (resource as { blob?: unknown }).blob === 'string'
  );
}

function toFileBlob({ resource }: BlobResourceBlock): McpFileBlob {
  return {
    blob: resource.blob,
    mimeType:
      typeof resource.mimeType === 'string' ? resource.mimeType : undefined,
    uri: typeof resource.uri === 'string' ? resource.uri : undefined,
  };
}
