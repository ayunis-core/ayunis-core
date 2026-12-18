import {
  useSuperAdminUsageControllerGetCategoryUsage,
  type SuperAdminUsageControllerGetCategoryUsageParams,
} from '@/shared/api';

export function useSuperAdminCategoryUsage(
  orgId: string,
  params?: SuperAdminUsageControllerGetCategoryUsageParams,
) {
  return useSuperAdminUsageControllerGetCategoryUsage(orgId, params);
}
