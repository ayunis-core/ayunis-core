import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { EditJsxTool } from 'src/domain/tools/domain/tools/edit-jsx-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ApplyEditsToArtifactUseCase } from 'src/domain/artifacts/application/use-cases/apply-edits-to-artifact/apply-edits-to-artifact.use-case';
import { ApplyEditsToArtifactCommand } from 'src/domain/artifacts/application/use-cases/apply-edits-to-artifact/apply-edits-to-artifact.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ArtifactExpectedVersionMismatchError } from 'src/domain/artifacts/application/artifacts.errors';
import { ApplicationError } from 'src/common/errors/base.error';
import {
  jsxVersionConflictError,
  validateJsxToolInput,
} from 'src/domain/tools/application/util/jsx-tool-errors.util';
import { UUID } from 'crypto';

@Injectable()
export class EditJsxToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(EditJsxToolHandler.name);

  constructor(
    private readonly applyEditsToArtifactUseCase: ApplyEditsToArtifactUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: EditJsxTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input } = params;
    this.logger.log('Executing edit_jsx tool');

    const validatedInput = validateJsxToolInput(tool, input);
    try {
      const edits = validatedInput.edits.map((edit) => ({
        oldText: edit.old_text,
        newText: edit.new_text,
      }));

      const version = await this.applyEditsToArtifactUseCase.execute(
        new ApplyEditsToArtifactCommand({
          artifactId: validatedInput.artifact_id as UUID,
          edits,
          authorType: AuthorType.ASSISTANT,
          expectedVersionNumber: validatedInput.expected_version,
          expectedType: ArtifactType.JSX,
        }),
      );

      const editWord = edits.length === 1 ? 'edit' : 'edits';
      return `JSX artifact edited successfully. Applied ${edits.length} ${editWord} to artifact ID: ${validatedInput.artifact_id}, now at version: ${version.versionNumber}`;
    } catch (error) {
      throw this.toToolError(error, tool.name);
    }
  }

  private toToolError(
    error: unknown,
    toolName: string,
  ): ToolExecutionFailedError {
    if (error instanceof ArtifactExpectedVersionMismatchError) {
      return jsxVersionConflictError(toolName, error);
    }
    // Not found, type mismatch, unmatched or ambiguous old_text and content
    // size: each message tells the model how to correct its call.
    if (error instanceof ApplicationError && error.statusCode < 500) {
      return new ToolExecutionFailedError({
        toolName,
        message: error.message,
        exposeToLLM: true,
      });
    }
    this.logger.error({ err: error }, 'Failed to execute edit_jsx tool');
    return new ToolExecutionFailedError({
      toolName,
      message: error instanceof Error ? error.message : 'Unknown error',
      exposeToLLM: false,
    });
  }
}
