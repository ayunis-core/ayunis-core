import { Injectable, Logger } from '@nestjs/common';
import { KnowledgeQueryTool } from 'src/domain/tools/domain/tools/knowledge-query-tool.entity';
import type { UUID } from 'crypto';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { QueryKnowledgeBaseUseCase } from 'src/domain/knowledge-bases/application/use-cases/query-knowledge-base/query-knowledge-base.use-case';
import { QueryKnowledgeBaseQuery } from 'src/domain/knowledge-bases/application/use-cases/query-knowledge-base/query-knowledge-base.query';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ContextService } from 'src/common/context/services/context.service';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { handleEmbeddingError } from 'src/domain/tools/application/util/embedding-error.util';
import { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';

@Injectable()
export class KnowledgeQueryToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(KnowledgeQueryToolHandler.name);

  constructor(
    private readonly queryKnowledgeBaseUseCase: QueryKnowledgeBaseUseCase,
    private readonly contextService: ContextService,
  ) {
    super();
  }

  async execute(params: {
    tool: KnowledgeQueryTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log({ tool: tool.name, input }, 'execute');

    try {
      const validatedInput = tool.validateParams(input);
      const userId = this.contextService.get('userId');
      if (!userId) {
        throw new ToolExecutionFailedError({
          toolName: tool.name,
          message: 'User not authenticated',
          exposeToLLM: false,
        });
      }

      const results = await this.queryKnowledgeBaseUseCase.execute(
        new QueryKnowledgeBaseQuery({
          knowledgeBaseIds: validatedInput.knowledgeBaseIds as UUID[],
          queries: validatedInput.queries,
          userId,
          threadId: context.threadId,
        }),
      );

      const formatted = results.map((result) => ({
        chunkId: result.chunk.id,
        citable: result.sourceCreatedBy !== SourceCreator.SYSTEM,
        content: result.chunk.content,
        startLine: (result.chunk.meta.startLine as number | undefined) ?? null,
        endLine: (result.chunk.meta.endLine as number | undefined) ?? null,
        fileName: (result.chunk.meta.fileName as string | undefined) ?? null,
        documentId: result.sourceId,
        documentName: result.sourceName,
        matchedQueries: result.matchedQueries,
      }));

      return JSON.stringify(formatted);
    } catch (error) {
      if (error instanceof ToolExecutionFailedError) {
        throw error;
      }
      return this.handleError(error, tool.name);
    }
  }

  private handleError(error: unknown, toolName: string): never {
    this.logger.error({ err: error }, 'execute');

    if (error instanceof KnowledgeBaseNotFoundError) {
      throw new ToolExecutionFailedError({
        toolName,
        message: `${error.message}. It may have been deleted or you may not have access.`,
        exposeToLLM: true,
      });
    }

    handleEmbeddingError(error, toolName);
  }
}
