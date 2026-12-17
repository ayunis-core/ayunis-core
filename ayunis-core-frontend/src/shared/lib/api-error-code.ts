import { isApiError } from '@/shared/api/transport';

/** The `code` of an API error response, e.g. `THREAD_NOT_FOUND`. */
export function apiErrorCode(error: unknown): string | undefined {
  return isApiError(error) ? error.code : undefined;
}
