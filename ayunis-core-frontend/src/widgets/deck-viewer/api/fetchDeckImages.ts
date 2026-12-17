import { isAxiosError } from 'axios';
import { artifactsControllerFindImage } from '@ayunis/api-client';
import type { ArtifactImageDataResponseDto } from '@ayunis/api-client/schemas';
import type { SandboxImage } from '@ayunis/artifact-sandbox/srcdoc';

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () =>
      reject(reader.error ?? new Error('Unreadable image'));
    reader.readAsDataURL(blob);
  });
}

/**
 * The sandbox's policy loads images from `data:` URLs only, so the bytes go
 * in as one. Null when the deck no longer has the image; any other failure
 * throws, so that a query retries it instead of keeping the image missing.
 */
export async function fetchDeckImage(
  artifactId: string,
  name: string,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    return await toDataUrl(
      await artifactsControllerFindImage(artifactId, name, signal),
    );
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

/** A check loads the images once; one that fails goes in as missing. */
export function fetchDeckImages(
  artifactId: string,
  images: readonly ArtifactImageDataResponseDto[],
  signal: AbortSignal,
): Promise<SandboxImage[]> {
  return Promise.all(
    images.map(async ({ name }) => {
      try {
        return { name, src: await fetchDeckImage(artifactId, name, signal) };
      } catch (error) {
        if (signal.aborted) throw error;
        return { name, src: null };
      }
    }),
  );
}
