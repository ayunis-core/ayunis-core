import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { EditDeckTool } from 'src/domain/tools/domain/tools/edit-deck-tool.entity';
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

@Injectable()
export class EditDeckToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(EditDeckToolHandler.name);

  constructor(
    private readonly applyDeckOperationsUseCase: ApplyDeckOperationsUseCase,
    private readonly datasetBindings: JsxDatasetBindingsService,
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
    if (
      operations.length +
        (validatedInput.datasets?.length ?? 0) +
        (removals?.length ?? 0) ===
      0
    ) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message:
          'Nothing to change: pass at least one operation, or datasets or remove_datasets.',
        exposeToLLM: true,
      });
    }
    try {
      const datasets = await this.datasetBindings.resolve({
        toolName: tool.name,
        threadId: context.threadId,
        datasets: validatedInput.datasets,
      });
      const result = await this.applyDeckOperationsUseCase.execute(
        new ApplyDeckOperationsCommand({
          artifactId: validatedInput.artifact_id as UUID,
          operations,
          authorType: AuthorType.ASSISTANT,
          expectedVersionNumber: validatedInput.expected_version,
          datasets,
          removeDatasets: removals,
        }),
      );

      return `Deck edited successfully. Artifact ID: ${validatedInput.artifact_id}, now at version: ${result.version.versionNumber}. ${describeDeckChanges(result.changes)} Slide IDs in order: ${result.slideIds.join(', ')}.${describeBindings(datasets, removals)}`;
    } catch (error) {
      throw toDeckToolError(error, tool.name, this.logger);
    }
  }
}
