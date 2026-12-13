import { useSuperAdminFeatureFlagsControllerGetPlatformFeatureFlags } from '@ayunis/api-client';

export function usePlatformFeatureFlags() {
  const { data, isLoading, isError, isFetching } =
    useSuperAdminFeatureFlagsControllerGetPlatformFeatureFlags();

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
