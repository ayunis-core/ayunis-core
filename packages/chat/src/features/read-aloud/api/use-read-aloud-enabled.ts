import { useSessionData } from '#/shared/api/use-session-data.ts';

/** Read aloud follows the instance's toggle; off until the toggles load. */
export function useReadAloudEnabled(): boolean {
  const toggles = useSessionData('featureToggles');
  return !toggles.error && toggles.data?.readAloudEnabled === true;
}
