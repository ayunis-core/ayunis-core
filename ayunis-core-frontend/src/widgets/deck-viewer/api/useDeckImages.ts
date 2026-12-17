import { useCallback } from 'react';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import type { ArtifactImageDataResponseDto } from '@ayunis/api-client/schemas';
import type { SandboxImage } from '@ayunis/artifact-sandbox/srcdoc';
import { fetchDeckImage } from './fetchDeckImages';

/**
 * The deck's images as the sandbox takes them; undefined until every one of
 * them loaded or failed after its retries. An image is cached by its ID,
 * which changes when its name is bound to another image, so switching
 * versions or editing slides doesn't load the same image again. A failed
 * image isn't cached, so the next viewer that opens the deck tries again.
 */
export function useDeckImages(
  artifactId: string,
  images: readonly ArtifactImageDataResponseDto[] | undefined,
): readonly SandboxImage[] | undefined {
  const combine = useCallback(
    (results: UseQueryResult<string | null>[]) => {
      if (!images || results.some((result) => result.isPending)) {
        return undefined;
      }
      return images.map(({ name }, index) => ({
        name,
        src: results[index].data ?? null,
      }));
    },
    [images],
  );
  return useQueries({
    queries: (images ?? []).map((image) => ({
      queryKey: ['deck-image', artifactId, image.id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchDeckImage(artifactId, image.name, signal),
      staleTime: Infinity,
    })),
    combine,
  });
}
