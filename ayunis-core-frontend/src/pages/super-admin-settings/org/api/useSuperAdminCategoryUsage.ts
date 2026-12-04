import {
  useSuperAdminUsageControllerGetCategoryUsage,
  type SuperAdminUsageControllerGetCategoryUsageParams,
} from '@ayunis/api-client';

export function useSuperAdminCategoryUsage(
  orgId: string,
  params?: SuperAdminUsageControllerGetCategoryUsageParams,
) {
  return useSuperAdminUsageControllerGetCategoryUsage(orgId, params);
}
