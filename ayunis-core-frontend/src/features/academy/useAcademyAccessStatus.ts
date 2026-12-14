import {
  useAcademyAccessControllerGetStatus,
  getAcademyAccessControllerGetStatusQueryKey,
} from '@ayunis/api-client/endpoints';
import type { AcademyAccessStatusResponseDto } from '@ayunis/api-client/schemas';

const DEFAULT_STALE_TIME_MS = 5 * 60 * 1000;

interface AcademyAccessStatus {
  status: AcademyAccessStatusResponseDto | undefined;
  /**
   * Whether the certificate gate is currently blocking this user. Stays false
   * while the status is loading or errored: an outage of the access endpoint
   * must never lock people out of the product.
   */
  isGated: boolean;
  isLoading: boolean;
}

export function useAcademyAccessStatus(): AcademyAccessStatus {
  const { data, isLoading } = useAcademyAccessControllerGetStatus({
    query: {
      queryKey: getAcademyAccessControllerGetStatusQueryKey(),
      // The global client retries 5xx three times with backoff, which would
      // leave the composer disabled for seconds during an outage.
      retry: false,
      // A blocked user can be unblocked from outside this tab (an admin records
      // a training or lifts the requirement), so a blocked answer is never reused.
      staleTime: ({ state }) =>
        state.data?.allowed === false ? 0 : DEFAULT_STALE_TIME_MS,
    },
  });

  return {
    status: data,
    isGated: data ? !data.allowed : false,
    isLoading,
  };
}
