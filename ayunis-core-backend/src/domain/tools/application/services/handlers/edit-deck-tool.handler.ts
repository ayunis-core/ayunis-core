import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import {
  EditDeckTool,
  type EditDeckToolParameters,
} from 'src/domain/tools/domain/tools/edit-deck-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { ApplyDeckOperationsUseCase } from 'src/domain/artifacts/application/use-cases/apply-deck-operations/apply-deck-operations.use-case';
import { ApplyDeckOperationsCommand } from 'src/domain/artifacts/application/use-cases/apply-deck-operations/apply-deck-operations.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { validateJsxToolInput } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import {
  describeDeckChanges,
  toDeckOperations,
  toDeckToolError,
} from 'src/domain/tools/application/util/deck-tool.util';
import {
  describeBindings,
  JsxDatasetBindingsService,
} from 'src/domain/tools/application/services/jsx-dataset-bindings.service';
import {
  DeckImageBindingsService,
  describeImageBindings,
} from 'src/domain/tools/application/services/deck-image-bindings.service';

@Injectable()
export class EditDeckToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(EditDeckToolHandler.name);

  constructor(
    private readonly applyDeckOperationsUseCase: ApplyDeckOperationsUseCase,
    private readonly datasetBindings: JsxDatasetBindingsService,
    private readonly imageBindings: DeckImageBindingsService,
  ) {
    super();
  }

  async execute(params: {
    tool: EditDeckTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing edit_deck tool');

    const validatedInput = validateJsxToolInput(tool, input);
    const operations = toDeckOperations(validatedInput.operations, tool.name);
    const removals = validatedInput.remove_datasets;
    const imageRemovals = validatedInput.remove_images;
    assertSomethingToChange(validatedInput, operations.length, tool.name);
    try {
      const datasets = await this.datasetBindings.resolve({
        toolName: tool.name,
        threadId: context.threadId,
        datasets: validatedInput.datasets,
      });
      const images = await this.imageBindings.resolve({
        toolName: tool.name,
        threadId: context.threadId,
        images: validatedInput.images,
      });
      const result = await this.applyDeckOperationsUseCase.execute(
        new ApplyDeckOperationsCommand({
          artifactId: validatedInput.artifact_id as UUID,
          operations,
          authorType: AuthorType.ASSISTANT,
          expectedVersionNumber: validatedInput.expected_version,
          datasets,
          removeDatasets: removals,
          images,
          removeImages: imageRemovals,
        }),
      );

      return `Deck edited successfully. Artifact ID: ${validatedInput.artifact_id}, now at version: ${result.version.versionNumber}. ${describeDeckChanges(result.changes)} Slide IDs in order: ${result.slideIds.join(', ')}.${describeBindings(datasets, removals)}${describeImageBindings(images, imageRemovals)}`;
    } catch (error) {
      throw toDeckToolError(error, tool.name, this.logger);
    }
  }
}

function assertSomethingToChange(
  input: EditDeckToolParameters,
  operationCount: number,
  toolName: string,
): void {
  const bindings = [
    input.datasets,
    input.remove_datasets,
    input.images,
    input.remove_images,
  ];
  if (operationCount > 0 || bindings.some((list) => list?.length)) return;
  throw new ToolExecutionFailedError({
    toolName,
    message:
      'Nothing to change: pass at least one operation, or datasets, images, remove_datasets or remove_images.',
    exposeToLLM: true,
  });
}
