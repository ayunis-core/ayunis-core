import type { QueryClient } from '@tanstack/react-query';
import {
  getEnvironmentsControllerGetQueryKey,
  getEnvironmentsControllerListQueryKey,
} from '@ayunis/api-client';

export function invalidateEnvironmentQueries(
  queryClient: QueryClient,
  environmentId: string,
): void {
  void queryClient.invalidateQueries({
    queryKey: getEnvironmentsControllerListQueryKey(),
  });
  void queryClient.invalidateQueries({
    queryKey: getEnvironmentsControllerGetQueryKey(environmentId),
  });
}
