import type { SandboxDataset } from '@ayunis/artifact-sandbox/srcdoc';
import {
  getArtifactsControllerFindDataQueryKey,
  useArtifactsControllerFindData,
} from '@ayunis/api-client';

const NO_DATASETS: readonly SandboxDataset[] = [];

/**
 * The datasets of one JSX version; undefined while they load. Without any
 * data (failed load) every dataset is unavailable and the rest of the
 * dashboard still renders; a failed refresh keeps the data already loaded.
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
    isLoading,
  };
}
