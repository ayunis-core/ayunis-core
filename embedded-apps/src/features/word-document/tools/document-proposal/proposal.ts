import type { ArtifactResponseDto } from '@/shared/api/schemas';
import { previewDocumentHtml } from '@/features/word-document/tools/document-proposal/preview';

export interface ProposalReference {
  readonly artifactId: string;
  readonly version: number;
}

const ARTIFACT_ID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export function parseProposalReference(
  result?: string,
): ProposalReference | undefined {
  if (!result) return undefined;
  try {
    const parsed: unknown = JSON.parse(result);
    if (!parsed || typeof parsed !== 'object') return undefined;
    const { artifactId, version } = parsed as Record<string, unknown>;
    if (typeof artifactId !== 'string' || !ARTIFACT_ID.test(artifactId)) {
      return undefined;
    }
    if (
      typeof version !== 'number' ||
      !Number.isSafeInteger(version) ||
      version < 1
    ) {
      return undefined;
    }
    return { artifactId, version };
  } catch {
    return undefined;
  }
}

export function findProposalVersion(
  reference: ProposalReference,
  threadId: string,
  artifact: ArtifactResponseDto | undefined,
) {
  if (
    artifact?.id !== reference.artifactId ||
    artifact.threadId !== threadId ||
    artifact.type !== 'document'
  ) {
    return undefined;
  }
  return artifact.versions?.find(
    ({ artifactId, versionNumber }) =>
      artifactId === reference.artifactId &&
      versionNumber === reference.version,
  );
}

export function resolveProposal(
  reference: ProposalReference,
  threadId: string,
  artifact: ArtifactResponseDto | undefined,
) {
  const version = findProposalVersion(reference, threadId, artifact);
  if (!artifact || !version) return undefined;

  const preview = previewDocumentHtml(version.content);
  return preview ? { title: artifact.title, preview } : undefined;
}
