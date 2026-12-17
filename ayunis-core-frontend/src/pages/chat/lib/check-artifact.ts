import { isAxiosError } from 'axios';
import type { ArtifactResponseDto } from '@ayunis/api-client/schemas';
import {
  checkJsxArtifact,
  fetchCheckedArtifact,
  textOutcome,
  type ArtifactCheckContext,
  type ArtifactCheckOutcome,
} from '@/widgets/jsx-artifact-renderer';
import { checkDeckArtifact } from '@/widgets/deck-viewer';

function readParams(params: Record<string, unknown>) {
  const { artifact_id: artifactId, version, slide_ids: slideIds } = params;
  return {
    artifactId: typeof artifactId === 'string' ? artifactId : '',
    version: typeof version === 'number' ? version : undefined,
    slideIds: Array.isArray(slideIds)
      ? slideIds.filter((id): id is string => typeof id === 'string')
      : undefined,
  };
}

async function loadArtifact(
  artifactId: string,
  signal: AbortSignal,
): Promise<ArtifactResponseDto | string> {
  try {
    return await fetchCheckedArtifact(artifactId, signal);
  } catch (error) {
    if (signal.aborted) throw error;
    const status = isAxiosError(error) ? error.response?.status : undefined;
    return status === 404 || status === 400
      ? `Artifact ${artifactId} was not found.`
      : `The check could not load artifact ${artifactId}. Try again.`;
  }
}

/**
 * The model's `check_artifact`: renders an interactive view or the slides of
 * a deck in this browser and describes what went wrong.
 */
export async function checkArtifact(
  params: Record<string, unknown>,
  context: ArtifactCheckContext,
): Promise<ArtifactCheckOutcome> {
  const { artifactId, version, slideIds } = readParams(params);
  const artifact = await loadArtifact(artifactId, context.signal);
  if (typeof artifact === 'string') return textOutcome(artifact);
  if (artifact.type === 'jsx') {
    return checkJsxArtifact(artifact, version, context);
  }
  if (artifact.type === 'deck') {
    return checkDeckArtifact(artifact, { version, slideIds }, context);
  }
  return textOutcome(
    `Artifact ${artifact.id} is a ${artifact.type} artifact. check_artifact only checks JSX artifacts and decks.`,
  );
}
