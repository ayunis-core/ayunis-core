import {
  artifactsControllerFindData,
  artifactsControllerFindOne,
} from '@ayunis/api-client';
import type {
  ArtifactDataResponseDto,
  ArtifactDatasetDataResponseDto,
  ArtifactResponseDto,
} from '@ayunis/api-client/schemas';

export function fetchCheckedArtifact(
  artifactId: string,
  signal: AbortSignal,
): Promise<ArtifactResponseDto> {
  return artifactsControllerFindOne(artifactId, signal);
}

/** Null when the data could not be loaded; the preview then renders without it. */
export async function fetchCheckedData(
  artifactId: string,
  versionNumber: number,
  signal: AbortSignal,
): Promise<ArtifactDataResponseDto | null> {
  try {
    return await artifactsControllerFindData(
      artifactId,
      { version: versionNumber },
      signal,
    );
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  }
}

export async function fetchCheckedDatasets(
  artifactId: string,
  versionNumber: number,
  signal: AbortSignal,
): Promise<ArtifactDatasetDataResponseDto[] | null> {
  const data = await fetchCheckedData(artifactId, versionNumber, signal);
  return data?.datasets ?? null;
}
