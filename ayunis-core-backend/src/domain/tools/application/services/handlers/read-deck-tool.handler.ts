import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ReadDeckTool } from 'src/domain/tools/domain/tools/read-deck-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { FindArtifactWithVersionsUseCase } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.use-case';
import { FindArtifactWithVersionsQuery } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.query';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { DeckContent } from 'src/domain/artifacts/domain/value-objects/deck-content';
import { validateJsxToolInput } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import { toDeckToolError } from 'src/domain/tools/application/util/deck-tool.util';
import { buildDeckReadResult } from 'src/domain/tools/application/util/deck-outline.util';
import { serializeTextResult } from 'src/domain/tools/application/util/tool-text-budget.util';

@Injectable()
export class ReadDeckToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(ReadDeckToolHandler.name);

  constructor(
    private readonly findArtifactWithVersionsUseCase: FindArtifactWithVersionsUseCase,
  ) {
    super();
  }

  async execute(params: {
    tool: ReadDeckTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input } = params;
    this.logger.log('Executing read_deck tool');

    const { artifact_id: artifactId, slide_ids: slideIds = [] } =
      validateJsxToolInput(tool, input);

    try {
      const artifact = await this.findArtifactWithVersionsUseCase.execute(
        new FindArtifactWithVersionsQuery({ artifactId: artifactId as UUID }),
      );
      if (artifact.type !== ArtifactType.DECK) {
        throw new ToolExecutionFailedError({
          toolName: tool.name,
          message: `Artifact ${artifact.id} is a ${artifact.type} artifact, not a deck. read_deck only reads decks.`,
          exposeToLLM: true,
        });
      }
      const current = artifact.versions.find(
        (version) => version.versionNumber === artifact.currentVersionNumber,
      );
      if (!current) {
        throw new Error(
          `Current version ${artifact.currentVersionNumber} not found for deck ${artifact.id}`,
        );
      }
      const result = buildDeckReadResult({
        artifactId: artifact.id,
        title: artifact.title,
        version: artifact.currentVersionNumber,
        deck: DeckContent.parse(current.content),
        slideIds,
      });
      return serializeTextResult(result, tool.name);
    } catch (error) {
      throw toDeckToolError(error, tool.name, this.logger);
    }
  }
}
