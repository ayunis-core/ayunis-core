import { useSuperAdminPlatformConfigControllerGetFairUseWindows } from '@ayunis/api-client';

export default function useFairUseWindows() {
  const { data, isLoading, isError } =
    useSuperAdminPlatformConfigControllerGetFairUseWindows();

  return { windows: data, isLoading, isError };
}
