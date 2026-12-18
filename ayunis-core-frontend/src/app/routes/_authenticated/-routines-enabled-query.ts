import type { QueryClient } from '@tanstack/react-query';
import {
  appControllerFeatureToggles,
  getAppControllerFeatureTogglesQueryKey,
} from '@/shared/api/endpoints';
import type { FeatureTogglesResponseDto } from '@/shared/api/schemas';

export function getFeatureToggles(
  queryClient: QueryClient,
): Promise<FeatureTogglesResponseDto> {
  return queryClient.query({
    queryKey: getAppControllerFeatureTogglesQueryKey(),
    queryFn: () => appControllerFeatureToggles(),
  });
}
