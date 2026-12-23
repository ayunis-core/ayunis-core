import { useCapabilities } from '#/engine/index.ts';

/** Read aloud follows the session's capabilities; off until they load. */
export function useReadAloudEnabled(): boolean {
  return useCapabilities().readAloud;
}
