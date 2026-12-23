import { useSessionData } from '#/engine/client/use-session-data.ts';
import type { FeatureTogglesResponseDto } from '@ayunis/api-client/schemas';

/** Whether the instance turned a feature on; off until the toggles load. */
export function useChatFeature(feature: keyof FeatureTogglesResponseDto) {
  const toggles = useSessionData('featureToggles');
  return !toggles.error && toggles.data?.[feature] === true;
}
