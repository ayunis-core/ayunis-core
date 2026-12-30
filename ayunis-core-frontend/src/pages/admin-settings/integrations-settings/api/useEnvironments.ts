import { useEnvironmentsControllerList } from '@ayunis/api-client';

export function useEnvironments() {
  const { data, isLoading, isError, refetch } = useEnvironmentsControllerList();

  return {
    environments: data ?? [],
    isLoading,
    isError,
    refetch,
  };
}
