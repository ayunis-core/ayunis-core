import { useAppControllerFeatureToggles } from '@/shared/api/endpoints';
import type { FeatureTogglesResponseDto } from '@/shared/api/schemas';

/** Whether the instance turned a feature on; off until the toggles load. */
export function useChatFeature(feature: keyof FeatureTogglesResponseDto) {
  const toggles = useAppControllerFeatureToggles();
  return !toggles.error && toggles.data?.[feature] === true;
}
