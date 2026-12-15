import { RetrieveMcpResourceUseCase } from 'src/domain/mcp/application/use-cases/retrieve-mcp-resource/retrieve-mcp-resource.use-case';
import { McpIntegrationResource } from 'src/domain/tools/domain/tools/mcp-integration-resource.entity';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { RetrieveMcpResourceCommand } from 'src/domain/mcp/application/use-cases/retrieve-mcp-resource/retrieve-mcp-resource.command';
import { Injectable, Logger } from '@nestjs/common';
import { ApplicationError } from 'src/common/errors/base.error';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { parseCSV } from 'src/common/util/csv';
import { CreateCSVDataSourceCommand } from 'src/domain/sources/application/use-cases/create-data-source/create-data-source.command';
import { CreateDataSourceUseCase } from 'src/domain/sources/application/use-cases/create-data-source/create-data-source.use-case';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import { AddSourceCommand } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source.command';
import { AddSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import { FindThreadUseCase } from 'src/domain/threads/application/use-cases/find-thread/find-thread.use-case';
import { FindThreadQuery } from 'src/domain/threads/application/use-cases/find-thread/find-thread.query';
import {
  type McpFileBlob,
  McpFileImportService,
} from 'src/domain/tools/application/services/mcp-file-import.service';

interface TextContent {
  text: string;
  mimeType?: string;
}

@Injectable()
export class McpIntegrationResourceHandler implements ToolExecutionHandler {
  private readonly logger = new Logger(McpIntegrationResourceHandler.name);

  constructor(
    private readonly retrieveMcpResourceUseCase: RetrieveMcpResourceUseCase,
    private readonly createDataSourceUseCase: CreateDataSourceUseCase,
    private readonly addSourceToThreadUseCase: AddSourceToThreadUseCase,
    private readonly findThreadUseCase: FindThreadUseCase,
    private readonly mcpFileImportService: McpFileImportService,
  ) {}

  async execute(params: {
    tool: McpIntegrationResource;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    const { resourceUri } = tool.validateParams(input);
    try {
      const { contents } = await this.retrieveMcpResourceUseCase.execute(
        new RetrieveMcpResourceCommand(
          tool.integrationId,
          resourceUri,
          undefined,
          context.signal,
        ),
      );
      const lines: string[] = [];
      const text = contents.find((item) => 'text' in item);
      if (text) {
        lines.push(await this.textOutput(text, resourceUri, context));
      }
      lines.push(...(await this.importFiles(contents, context)));
      return lines.length > 0
        ? lines.join('\n')
        : `Resource "${resourceUri}" has no content.`;
    } catch (error) {
      context.signal?.throwIfAborted();
      if (error instanceof ApplicationError) throw error;
      this.logger.error({ err: error }, 'error');
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message:
          error instanceof Error
            ? error.message
            : 'Unexpected error occurred while retrieving MCP resource',
        exposeToLLM: true,
      });
    }
  }

  private async textOutput(
    content: TextContent,
    resourceUri: string,
    context: ToolExecutionContext,
  ): Promise<string> {
    if (content.mimeType !== 'text/csv') return JSON.stringify(content.text);
    const { thread } = await this.findThreadUseCase.execute(
      new FindThreadQuery(context.threadId),
    );
    const csv = parseCSV(content.text);
    const source = await this.createDataSourceUseCase.execute(
      new CreateCSVDataSourceCommand({
        name: `MCP Resource: ${resourceUri}`,
        data: { headers: csv.headers, rows: csv.data },
        createdBy: SourceCreator.SYSTEM,
      }),
    );
    await this.addSourceToThreadUseCase.execute(
      new AddSourceCommand(thread, source),
    );
    return `CSV resource imported as data source with ID ${source.id}. You can now analyze this data through code execution.`;
  }

  // Files reach the model as thread sources, never as base64. Imported one
  // after another, so the thread's source cap counts the files before them.
  private async importFiles(
    contents: ReadonlyArray<TextContent | McpFileBlob>,
    context: ToolExecutionContext,
  ): Promise<string[]> {
    const lines: string[] = [];
    for (const item of contents) {
      if (!('blob' in item)) continue;
      context.signal?.throwIfAborted();
      lines.push(
        await this.mcpFileImportService.import(
          item,
          lines.length + 1,
          context.threadId,
        ),
      );
    }
    return lines;
  }
}
