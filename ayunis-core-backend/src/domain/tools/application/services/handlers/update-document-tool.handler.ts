import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { UpdateDocumentTool } from 'src/domain/tools/domain/tools/update-document-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';
import { UpdateArtifactCommand } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactExpectedVersionMismatchError } from 'src/domain/artifacts/application/artifacts.errors';
import { UUID } from 'crypto';
import { documentToolResult } from 'src/domain/tools/application/util/document-tool-result.util';

@Injectable()
export class UpdateDocumentToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(UpdateDocumentToolHandler.name);

  constructor(private readonly updateArtifactUseCase: UpdateArtifactUseCase) {
    super();
  }

  async execute(params: {
    tool: UpdateDocumentTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing update_document tool');

    try {
      const validatedInput = tool.validateParams(input);

      const letterheadId = validatedInput.letterhead_id
        ? (validatedInput.letterhead_id as UUID)
        : undefined;

      const version = await this.updateArtifactUseCase.execute(
        new UpdateArtifactCommand({
          artifactId: validatedInput.artifact_id as UUID,
          documentThreadId: tool.asProposal ? context.threadId : undefined,
          content: validatedInput.content,
          authorType: AuthorType.ASSISTANT,
          expectedVersionNumber: validatedInput.expected_version,
          letterheadId,
        }),
      );

      return documentToolResult(
        'updated',
        version?.artifactId ?? (validatedInput.artifact_id as UUID),
        version?.versionNumber,
        tool.asProposal,
      );
    } catch (error) {
      if (error instanceof ToolExecutionFailedError) {
        throw error;
      }

      if (error instanceof ArtifactExpectedVersionMismatchError) {
        throw new ToolExecutionFailedError({
          toolName: tool.name,
          message: error.message,
          exposeToLLM: true,
        });
      }

      this.logger.error(
        { err: error },
        'Failed to execute update_document tool',
      );
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Unknown error',
        exposeToLLM: true,
      });
    }
  }
}
