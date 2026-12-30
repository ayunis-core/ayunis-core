import {
  getAccessibleEnvironmentsControllerListQueryKey,
  useAccessibleEnvironmentsControllerList,
} from '@ayunis/api-client/endpoints';

/** The remote environments the signed-in user may use. */
export function useAccessibleEnvironments() {
  const { data, error } = useAccessibleEnvironmentsControllerList({
    query: {
      queryKey: getAccessibleEnvironmentsControllerListQueryKey(),
    },
  });
  return { environments: data ?? [], isLoaded: data !== undefined, error };
}
