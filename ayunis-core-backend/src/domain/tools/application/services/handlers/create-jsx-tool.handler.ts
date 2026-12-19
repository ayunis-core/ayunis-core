import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { CreateJsxTool } from 'src/domain/tools/domain/tools/create-jsx-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { CreateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/create-artifact/create-artifact.use-case';
import { CreateArtifactCommand } from 'src/domain/artifacts/application/use-cases/create-artifact/create-artifact.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import {
  describeBindings,
  JsxDatasetBindingsService,
} from 'src/domain/tools/application/services/jsx-dataset-bindings.service';

@Injectable()
export class CreateJsxToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(CreateJsxToolHandler.name);

  constructor(
    private readonly createArtifactUseCase: CreateArtifactUseCase,
    private readonly datasetBindings: JsxDatasetBindingsService,
  ) {
    super();
  }

  async execute(params: {
    tool: CreateJsxTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing create_jsx tool');

    try {
      const validatedInput = tool.validateParams(input);
      const datasets = await this.datasetBindings.resolve({
        toolName: tool.name,
        threadId: context.threadId,
        datasets: validatedInput.datasets,
      });

      const artifact = await this.createArtifactUseCase.execute(
        new CreateArtifactCommand({
          threadId: context.threadId,
          type: ArtifactType.JSX,
          title: validatedInput.title,
          content: validatedInput.content,
          authorType: AuthorType.ASSISTANT,
          datasets,
        }),
      );

      return `JSX artifact created successfully. Artifact ID: ${artifact.id}, version: ${artifact.currentVersionNumber}.${describeBindings(datasets, undefined)}`;
    } catch (error) {
      if (error instanceof ToolExecutionFailedError) {
        throw error;
      }
      this.logger.error({ err: error }, 'Failed to execute create_jsx tool');
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: error instanceof Error ? error.message : 'Unknown error',
        exposeToLLM: true,
      });
    }
  }
}
