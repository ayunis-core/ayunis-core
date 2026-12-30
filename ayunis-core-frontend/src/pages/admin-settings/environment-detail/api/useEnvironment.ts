import { useEnvironmentsControllerGet } from '@ayunis/api-client';

/** An environment turns offline about a minute after its runner stops. */
const ENVIRONMENT_STATUS_REFRESH_MS = 15_000;

export function useEnvironment(environmentId: string) {
  const { data } = useEnvironmentsControllerGet(environmentId, {
    query: { refetchInterval: ENVIRONMENT_STATUS_REFRESH_MS },
  });
  return { environment: data };
}
