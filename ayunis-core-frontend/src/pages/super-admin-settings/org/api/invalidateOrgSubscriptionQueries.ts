import type { QueryClient } from '@tanstack/react-query';
import type { useRouter } from '@tanstack/react-router';
import {
  getSuperAdminSubscriptionsControllerGetSubscriptionHistoryQueryKey,
  getSuperAdminSubscriptionsControllerGetSubscriptionQueryKey,
  getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey,
} from '@ayunis/api-client';
import { invalidateOrgLifecycleQueries } from './invalidateOrgLifecycleQueries';

export function invalidateOrgSubscriptionQueries(
  queryClient: QueryClient,
  router: ReturnType<typeof useRouter>,
  orgId: string,
): void {
  const queryKeys = [
    getSuperAdminSubscriptionsControllerGetSubscriptionQueryKey(orgId),
    getSuperAdminSubscriptionsControllerGetSubscriptionHistoryQueryKey(orgId),
    // A subscription that has started ends the trial.
    getSuperAdminTrialsControllerGetTrialByOrgIdQueryKey(orgId),
  ];
  queryKeys.forEach((queryKey) => {
    void queryClient.invalidateQueries({ queryKey });
  });
  invalidateOrgLifecycleQueries(queryClient, orgId);
  void router.invalidate();
}
