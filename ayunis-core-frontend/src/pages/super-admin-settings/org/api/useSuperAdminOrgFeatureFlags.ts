import { useSuperAdminOrgFeatureFlagsControllerGetOrgFeatureFlags } from '@ayunis/api-client';

export function useSuperAdminOrgFeatureFlags(orgId: string) {
  const { data, isLoading, isError, isFetching } =
    useSuperAdminOrgFeatureFlagsControllerGetOrgFeatureFlags(orgId, {
      // A platform setting saved on another page changes what the org gets.
      query: { staleTime: 0 },
    });

  return {
    flags: data ?? [],
    isLoading,
    // A failed refetch after a save keeps the flags loaded before on screen.
    loadFailed: isError && data === undefined,
    // The flags on screen may be stale until a refetch, e.g. after a save of
    // another flag, has finished.
    isRefreshing: isFetching,
  };
}
