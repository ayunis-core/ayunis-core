import { Injectable, Logger } from '@nestjs/common';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { AssembleToolCommand } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.command';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { FindArtifactsByThreadUseCase } from 'src/domain/artifacts/application/use-cases/find-artifacts-by-thread/find-artifacts-by-thread.use-case';
import { FindArtifactsByThreadQuery } from 'src/domain/artifacts/application/use-cases/find-artifacts-by-thread/find-artifacts-by-thread.query';
import { FindArtifactWithVersionsUseCase } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.use-case';
import { FindArtifactWithVersionsQuery } from 'src/domain/artifacts/application/use-cases/find-artifact-with-versions/find-artifact-with-versions.query';
import { AuthorType } from 'src/domain/artifacts/domain/value-objects/author-type.enum';
import {
  Artifact,
  DeckArtifact,
  DiagramArtifact,
  DocumentArtifact,
  JsxArtifact,
  SpreadsheetArtifact,
} from 'src/domain/artifacts/domain/artifact.entity';
import { FindAllLetterheadsUseCase } from 'src/domain/letterheads/application/use-cases/find-all-letterheads/find-all-letterheads.use-case';
import type { Letterhead } from 'src/domain/letterheads/domain/letterhead.entity';
import { buildLetterheadSuffix } from 'src/domain/runs/application/util/letterhead-suffix.util';

/**
 * Assembles the artifact tools for a thread: documents, diagrams and
 * spreadsheets for `ArtifactsCapability`, JSX artifacts for
 * `InteractiveArtifactsCapability`, decks for `SlideDecksCapability`.
 */
@Injectable()
export class ArtifactToolAssemblerService {
  private readonly logger = new Logger(ArtifactToolAssemblerService.name);

  constructor(
    private readonly assembleToolsUseCase: AssembleToolUseCase,
    private readonly findArtifactsByThreadUseCase: FindArtifactsByThreadUseCase,
    private readonly findArtifactWithVersionsUseCase: FindArtifactWithVersionsUseCase,
    private readonly findAllLetterheadsUseCase: FindAllLetterheadsUseCase,
  ) {}

  async threadHasArtifacts(
    thread: Thread,
    matches: (artifact: Artifact) => boolean,
  ): Promise<boolean> {
    const artifacts = await this.findThreadArtifacts(thread);
    return artifacts.some(matches);
  }

  async assembleArtifactTools(thread: Thread): Promise<Tool[]> {
    const letterheads = await this.fetchLetterheadsSafe();
    const letterheadSuffix = buildLetterheadSuffix(letterheads);
    const threadArtifacts = await this.findThreadArtifacts(thread);

    return [
      await this.assembleCreateDocumentTool(letterheadSuffix),
      ...(await this.assembleDocumentEditTools(
        threadArtifacts,
        letterheadSuffix,
      )),
      await this.assembleTool(ToolType.CREATE_DIAGRAM),
      ...(await this.assembleUpdateToolForType(
        threadArtifacts.filter((a) => a instanceof DiagramArtifact),
        ToolType.UPDATE_DIAGRAM,
        'diagrams',
        (a) => `- ${a.id}: "${a.title}"`,
      )),
      await this.assembleTool(ToolType.CREATE_SPREADSHEET),
      ...(await this.assembleUpdateToolForType(
        threadArtifacts.filter((a) => a instanceof SpreadsheetArtifact),
        ToolType.UPDATE_SPREADSHEET,
        'spreadsheets',
        async (a) => {
          const full = await this.findArtifactWithVersionsUseCase.execute(
            new FindArtifactWithVersionsQuery({ artifactId: a.id }),
          );
          const currentVersion = full.versions.find(
            (v) => v.versionNumber === full.currentVersionNumber,
          );
          const warning =
            currentVersion?.authorType === AuthorType.USER
              ? ' (⚠ user-edited — ask the user for the latest values before updating)'
              : '';
          return `- ${a.id}: "${a.title}" (current version ${a.currentVersionNumber})${warning}`;
        },
      )),
    ];
  }

  /**
   * The edit, update and read tools are offered before the thread has a JSX
   * artifact, so the run that creates one can keep working on it with the ID
   * and version from the create_jsx result.
   */
  async assembleJsxTools(thread: Thread): Promise<Tool[]> {
    const jsxArtifacts = (await this.findThreadArtifacts(thread)).filter(
      (a) => a instanceof JsxArtifact,
    );
    return [
      await this.assembleTool(ToolType.CREATE_JSX),
      ...(await this.assembleListedTools(
        [ToolType.UPDATE_JSX, ToolType.EDIT_JSX, ToolType.READ_JSX],
        jsxArtifacts,
        'JSX artifacts',
      )),
      await this.assembleTool(ToolType.INSPECT_DATA),
      await this.assembleTool(ToolType.CHECK_ARTIFACT),
    ];
  }

  /**
   * Like the JSX tools, edit_deck and read_deck are offered before the thread
   * has a deck, so the run that creates one can keep working on it.
   */
  async assembleDeckTools(thread: Thread): Promise<Tool[]> {
    const decks = (await this.findThreadArtifacts(thread)).filter(
      (a) => a instanceof DeckArtifact,
    );
    return [
      await this.assembleTool(ToolType.CREATE_DECK),
      ...(await this.assembleListedTools(
        [ToolType.EDIT_DECK, ToolType.READ_DECK],
        decks,
        'decks',
      )),
      await this.assembleTool(ToolType.INSPECT_DATA),
      await this.assembleTool(ToolType.CHECK_ARTIFACT),
    ];
  }

  /** Appends the thread's artifacts with their current version to each tool. */
  private async assembleListedTools(
    types: readonly ToolType[],
    artifacts: readonly Artifact[],
    label: string,
  ): Promise<Tool[]> {
    const listing =
      artifacts.length > 0
        ? `\n\nAvailable ${label} in this conversation:\n${artifacts
            .map(
              (a) =>
                `- ${a.id}: "${a.title}" (current version ${a.currentVersionNumber})`,
            )
            .join('\n')}`
        : '';
    const tools: Tool[] = [];
    for (const type of types) {
      const tool = await this.assembleTool(type);
      if (listing) {
        tool.descriptionLong = `${tool.descriptionLong ?? tool.description}${listing}`;
      }
      tools.push(tool);
    }
    return tools;
  }

  private findThreadArtifacts(thread: Thread): Promise<Artifact[]> {
    return this.findArtifactsByThreadUseCase.execute(
      new FindArtifactsByThreadQuery({ threadId: thread.id }),
    );
  }

  private async assembleTool(type: ToolType): Promise<Tool> {
    return this.assembleToolsUseCase.execute(new AssembleToolCommand({ type }));
  }

  private async assembleCreateDocumentTool(
    letterheadSuffix: string,
  ): Promise<Tool> {
    const tool = await this.assembleTool(ToolType.CREATE_DOCUMENT);
    if (letterheadSuffix) {
      tool.descriptionLong = `${tool.descriptionLong ?? tool.description}${letterheadSuffix}`;
    }
    return tool;
  }

  private async assembleDocumentEditTools(
    threadArtifacts: Artifact[],
    letterheadSuffix: string,
  ): Promise<Tool[]> {
    const documents = threadArtifacts.filter(
      (a) => a instanceof DocumentArtifact,
    );

    const artifactLines: string[] = [];
    for (const a of documents) {
      const full = await this.findArtifactWithVersionsUseCase.execute(
        new FindArtifactWithVersionsQuery({ artifactId: a.id }),
      );
      const cur = full.versions.find(
        (v) => v.versionNumber === full.currentVersionNumber,
      );
      const warn =
        cur?.authorType === AuthorType.USER
          ? ' (⚠ user-edited — use read_document before editing)'
          : '';
      artifactLines.push(`- ${a.id}: "${a.title}"${warn}`);
    }

    const suffix =
      artifactLines.length > 0
        ? `\n\nAvailable documents in this conversation:\n${artifactLines.join('\n')}`
        : '';

    const toolTypes = [
      ToolType.UPDATE_DOCUMENT,
      ToolType.EDIT_DOCUMENT,
      ToolType.READ_DOCUMENT,
    ];
    const tools: Tool[] = [];
    for (const type of toolTypes) {
      const tool = await this.assembleToolsUseCase.execute(
        new AssembleToolCommand({ type }),
      );
      const extra =
        type === ToolType.UPDATE_DOCUMENT
          ? `${suffix}${letterheadSuffix}`
          : suffix;
      if (extra) {
        tool.descriptionLong = `${tool.descriptionLong ?? tool.description}${extra}`;
      }
      tools.push(tool);
    }
    return tools;
  }

  private async assembleUpdateToolForType(
    artifacts: Artifact[],
    toolType: ToolType,
    label: string,
    formatLine: (artifact: Artifact) => string | Promise<string>,
  ): Promise<Tool[]> {
    if (artifacts.length === 0) {
      return [];
    }

    const artifactLines = await Promise.all(
      artifacts.map(async (artifact) => formatLine(artifact)),
    );
    const suffix = `\n\nAvailable ${label} in this conversation:\n${artifactLines.join('\n')}`;

    const tool = await this.assembleToolsUseCase.execute(
      new AssembleToolCommand({ type: toolType }),
    );
    tool.descriptionLong = `${tool.descriptionLong ?? tool.description}${suffix}`;
    return [tool];
  }

  private async fetchLetterheadsSafe(): Promise<Letterhead[]> {
    try {
      return await this.findAllLetterheadsUseCase.execute();
    } catch (error) {
      this.logger.warn(
        {
          error: error instanceof Error ? error.message : 'Unknown error',
        },
        'Failed to fetch letterheads, continuing without them',
      );
      return [];
    }
  }
}
