import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { UpdateJsxTool } from 'src/domain/tools/domain/tools/update-jsx-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { UpdateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.use-case';
import { UpdateArtifactCommand } from 'src/domain/artifacts/application/use-cases/update-artifact/update-artifact.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import {
  ArtifactExpectedVersionMismatchError,
  ArtifactTypeMismatchError,
} from 'src/domain/artifacts/application/artifacts.errors';
import { jsxVersionConflictError } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import {
  describeBindings,
  JsxDatasetBindingsService,
} from 'src/domain/tools/application/services/jsx-dataset-bindings.service';
import { UUID } from 'crypto';

@Injectable()
export class UpdateJsxToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(UpdateJsxToolHandler.name);

  constructor(
    private readonly updateArtifactUseCase: UpdateArtifactUseCase,
    private readonly datasetBindings: JsxDatasetBindingsService,
  ) {
    super();
  }

  async execute(params: {
    tool: UpdateJsxTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing update_jsx tool');

    try {
      const validatedInput = tool.validateParams(input);
      const datasets = await this.datasetBindings.resolve({
        toolName: tool.name,
        threadId: context.threadId,
        datasets: validatedInput.datasets,
      });

      const version = await this.updateArtifactUseCase.execute(
        new UpdateArtifactCommand({
          artifactId: validatedInput.artifact_id as UUID,
          content: validatedInput.content,
          authorType: AuthorType.ASSISTANT,
          expectedVersionNumber: validatedInput.expected_version,
          expectedType: ArtifactType.JSX,
          datasets,
          removeDatasets: validatedInput.remove_datasets,
        }),
      );

      return `JSX artifact updated successfully. Artifact ID: ${validatedInput.artifact_id}, version: ${version?.versionNumber}.${describeBindings(datasets, validatedInput.remove_datasets)}`;
    } catch (error) {
      if (error instanceof ToolExecutionFailedError) {
        throw error;
      }

      if (error instanceof ArtifactExpectedVersionMismatchError) {
        throw jsxVersionConflictError(tool.name, error);
      }

      if (error instanceof ArtifactTypeMismatchError) {
        throw new ToolExecutionFailedError({
          toolName: tool.name,
          message: error.message,
          exposeToLLM: true,
        });
      }

      this.logger.error({ err: error }, 'Failed to execute update_jsx tool');
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Unknown error',
        exposeToLLM: true,
      });
    }
  }
}
