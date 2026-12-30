import type { QueryClient } from '@tanstack/react-query';
import {
  getEnvironmentsControllerGetQueryKey,
  type EnvironmentResponseDto,
} from '@ayunis/api-client';
import { invalidateEnvironmentQueries } from '@/pages/admin-settings/environment-detail/api/invalidateEnvironmentQueries';

/**
 * Applies only the part a save changed: the detail page saves its text fields
 * and each group of switches separately, possibly at the same time, and a
 * slower response's snapshot would otherwise revert a newer save.
 */
export function patchCachedEnvironment(
  queryClient: QueryClient,
  environmentId: string,
  patch: Partial<EnvironmentResponseDto>,
): void {
  queryClient.setQueryData<EnvironmentResponseDto>(
    getEnvironmentsControllerGetQueryKey(environmentId),
    (cached) => cached && { ...cached, ...patch },
  );
  invalidateEnvironmentQueries(queryClient, environmentId);
}
