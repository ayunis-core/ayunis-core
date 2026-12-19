import { Injectable, Logger } from '@nestjs/common';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { CreateDeckTool } from 'src/domain/tools/domain/tools/create-deck-tool.entity';
import { CreateArtifactUseCase } from 'src/domain/artifacts/application/use-cases/create-artifact/create-artifact.use-case';
import { CreateArtifactCommand } from 'src/domain/artifacts/application/use-cases/create-artifact/create-artifact.command';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import { validateJsxToolInput } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import { toDeckToolError } from 'src/domain/tools/application/util/deck-tool.util';
import {
  describeBindings,
  JsxDatasetBindingsService,
} from 'src/domain/tools/application/services/jsx-dataset-bindings.service';
import {
  DeckImageBindingsService,
  describeImageBindings,
} from 'src/domain/tools/application/services/deck-image-bindings.service';

@Injectable()
export class CreateDeckToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(CreateDeckToolHandler.name);

  constructor(
    private readonly createArtifactUseCase: CreateArtifactUseCase,
    private readonly datasetBindings: JsxDatasetBindingsService,
    private readonly imageBindings: DeckImageBindingsService,
  ) {
    super();
  }

  async execute(params: {
    tool: CreateDeckTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input, context } = params;
    this.logger.log('Executing create_deck tool');

    const validatedInput = validateJsxToolInput(tool, input);
    try {
      const deck = DeckContent.fromSlideCodes(validatedInput.slides);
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

      const artifact = await this.createArtifactUseCase.execute(
        new CreateArtifactCommand({
          threadId: context.threadId,
          type: ArtifactType.DECK,
          title: validatedInput.title,
          content: deck.serialize(),
          authorType: AuthorType.ASSISTANT,
          datasets,
          images,
        }),
      );

      return `Deck created successfully. Artifact ID: ${artifact.id}, version: ${artifact.currentVersionNumber}. Slide IDs in order: ${deck.slideIds.join(', ')}.${describeBindings(datasets, undefined)}${describeImageBindings(images, undefined)}`;
    } catch (error) {
      throw toDeckToolError(error, tool.name, this.logger);
    }
  }
}
