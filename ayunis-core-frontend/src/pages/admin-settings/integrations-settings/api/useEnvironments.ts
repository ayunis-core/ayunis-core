import { useEnvironmentsControllerList } from '@ayunis/api-client';

/** An environment turns offline about a minute after its runner stops. */
const ENVIRONMENT_STATUS_REFRESH_MS = 15_000;

export function useEnvironments() {
  const { data, isLoading, isError, refetch } = useEnvironmentsControllerList({
    query: { refetchInterval: ENVIRONMENT_STATUS_REFRESH_MS },
  });

  return {
    environments: data ?? [],
    isLoading,
    isError,
    refetch,
  };
}
