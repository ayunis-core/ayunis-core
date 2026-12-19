import type { SandboxDataset } from '@ayunis/artifact-sandbox/srcdoc';
import {
  getArtifactsControllerFindDataQueryKey,
  useArtifactsControllerFindData,
} from '@ayunis/api-client';
import type { ArtifactImageDataResponseDto } from '@ayunis/api-client/schemas';

const NO_DATASETS: readonly SandboxDataset[] = [];
const NO_IMAGES: readonly ArtifactImageDataResponseDto[] = [];

/**
 * The datasets of one JSX or deck version, and the images a deck holds;
 * undefined while they load. Without any data (failed load) every dataset
 * and image is unavailable and the rest still renders; a failed refresh
 * keeps the data already loaded.
 */
export function useArtifactData(
  artifactId: string,
  versionNumber: number | undefined,
) {
  const params = { version: versionNumber };
  const { data, isLoading, isError } = useArtifactsControllerFindData(
    artifactId,
    params,
    {
      query: {
        queryKey: getArtifactsControllerFindDataQueryKey(artifactId, params),
        enabled: versionNumber !== undefined,
        // Linked spreadsheets change without the dashboard changing, so a
        // reopened dashboard loads its data afresh instead of from the cache.
        staleTime: 0,
        gcTime: 0,
      },
    },
  );
  return {
    datasets: data?.datasets ?? (isError ? NO_DATASETS : undefined),
    images: data?.images ?? (isError ? NO_IMAGES : undefined),
    isLoading,
  };
}
