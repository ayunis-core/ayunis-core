import { isApiError } from '@/shared/api/transport';
import { useSuperAdminPlatformConfigControllerGetCreditsPerEuro } from '@/shared/api';

function isNotFoundError(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

export default function useCreditsPerEuro() {
  const { data, isLoading, isError, error } =
    useSuperAdminPlatformConfigControllerGetCreditsPerEuro();

  // 404 means the value hasn't been configured yet — not an error
  const isNotConfigured = isNotFoundError(error);

  return {
    creditsPerEuro: data?.creditsPerEuro,
    isLoading,
    isError: isError && !isNotConfigured,
    isNotConfigured,
  };
}
