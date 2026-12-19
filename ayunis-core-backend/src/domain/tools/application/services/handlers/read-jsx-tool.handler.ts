import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  ToolExecutionContext,
  ToolExecutionHandler,
} from 'src/domain/tools/application/ports/execution.handler.port';
import { ReadJsxTool } from 'src/domain/tools/domain/tools/read-jsx-tool.entity';
import { ToolExecutionFailedError } from 'src/domain/tools/application/tools.errors';
import { FindArtifactWithVersionsUseCase } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.use-case';
import { FindArtifactWithVersionsQuery } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.query';
import { ArtifactType } from 'src/domain/artifacts/domain/value-objects/artifact-type.enum';
import { ApplicationError } from 'src/common/errors/base.error';
import toolsConfig from 'src/config/tools.config';
import { serializeArtifactTextPage } from 'src/domain/tools/application/util/artifact-text-page.util';
import { validateJsxToolInput } from 'src/domain/tools/application/util/jsx-tool-errors.util';
import { UUID } from 'crypto';

@Injectable()
export class ReadJsxToolHandler extends ToolExecutionHandler {
  private readonly logger = new Logger(ReadJsxToolHandler.name);

  constructor(
    private readonly findArtifactWithVersionsUseCase: FindArtifactWithVersionsUseCase,
    @Inject(toolsConfig.KEY)
    private readonly config: ConfigType<typeof toolsConfig>,
  ) {
    super();
  }

  async execute(params: {
    tool: ReadJsxTool;
    input: Record<string, unknown>;
    context: ToolExecutionContext;
  }): Promise<string> {
    const { tool, input } = params;
    this.logger.log('Executing read_jsx tool');

    const {
      artifact_id: artifactId,
      startLine = 1,
      numLines = this.config.sourceGetText.maxLines,
    } = validateJsxToolInput(tool, input);

    const artifact = await this.findArtifactWithVersionsUseCase
      .execute(
        new FindArtifactWithVersionsQuery({ artifactId: artifactId as UUID }),
      )
      .catch((error: unknown) => {
        throw this.toToolError(error, tool.name);
      });

    if (artifact.type !== ArtifactType.JSX) {
      throw new ToolExecutionFailedError({
        toolName: tool.name,
        message: `Artifact ${artifact.id} is a ${artifact.type} artifact, not a JSX artifact. read_jsx only reads JSX artifacts.`,
        exposeToLLM: true,
      });
    }

    return serializeArtifactTextPage({
      toolName: tool.name,
      artifact,
      startLine,
      numLines,
      limits: this.config.sourceGetText,
      includeDatasets: true,
    });
  }

  private toToolError(
    error: unknown,
    toolName: string,
  ): ToolExecutionFailedError {
    if (error instanceof ApplicationError && error.statusCode < 500) {
      return new ToolExecutionFailedError({
        toolName,
        message: error.message,
        exposeToLLM: true,
      });
    }
    this.logger.error({ err: error }, 'Failed to execute read_jsx tool');
    return new ToolExecutionFailedError({
      toolName,
      message: error instanceof Error ? error.message : 'Unknown error',
      exposeToLLM: false,
    });
  }
}
