import { useEnvironmentsControllerGet } from '@ayunis/api-client';

export function useEnvironment(environmentId: string) {
  const { data } = useEnvironmentsControllerGet(environmentId);
  return { environment: data };
}
