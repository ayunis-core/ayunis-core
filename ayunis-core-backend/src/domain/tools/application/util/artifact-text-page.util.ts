import type { Artifact } from 'src/domain/artifacts/domain/artifact.entity';
import type { ToolsConfig } from 'src/config/tools.config';
import {
  paginateText,
  type TextPaginationResult,
} from 'src/domain/tools/application/util/text-extraction.util';
import { serializeTextResult } from 'src/domain/tools/application/util/tool-text-budget.util';

interface ArtifactTextPage {
  artifactId: string;
  title: string;
  version: number;
  totalLines: number;
  requestedStartLine: number;
  requestedNumLines: number;
  actualStartLine: number;
  actualEndLine: number;
  truncated: boolean;
  truncationReasons: TextPaginationResult['truncationReasons'];
  content: string;
  /** The datasets the current version reads (JSX artifacts). */
  datasets?: string[];
  nextPage: {
    artifact_id: string;
    startLine: number;
    numLines: number;
  } | null;
  paginationHint: string | null;
}

/**
 * One line-addressable page of an artifact's current version. Every page
 * carries the current version, so the model can pass it as expected_version.
 */
export function serializeArtifactTextPage(params: {
  toolName: string;
  artifact: Artifact;
  startLine: number;
  numLines: number;
  limits: ToolsConfig['sourceGetText'];
  includeDatasets?: boolean;
}): string {
  const { toolName, artifact, startLine, numLines } = params;
  const currentVersion = artifact.versions.find(
    (version) => version.versionNumber === artifact.currentVersionNumber,
  );
  if (!currentVersion) {
    throw new Error(
      `Current version ${artifact.currentVersionNumber} not found for artifact ${artifact.id}`,
    );
  }

  const page = paginateText({
    toolName,
    text: currentVersion.content,
    startLine,
    numLines,
    ...params.limits,
  });
  const result: ArtifactTextPage = {
    artifactId: artifact.id,
    title: artifact.title,
    version: artifact.currentVersionNumber,
    totalLines: page.totalLines,
    requestedStartLine: startLine,
    requestedNumLines: numLines,
    actualStartLine: page.actualStartLine,
    actualEndLine: page.actualEndLine,
    truncated: page.truncated,
    truncationReasons: page.truncationReasons,
    content: page.extractedText,
    ...(params.includeDatasets && { datasets: currentVersion.datasetNames }),
    nextPage: page.nextStartLine
      ? { artifact_id: artifact.id, startLine: page.nextStartLine, numLines }
      : null,
    paginationHint: page.nextStartLine
      ? `Call ${toolName} again with startLine ${page.nextStartLine} to continue.`
      : null,
  };
  return serializeTextResult(result, toolName);
}
