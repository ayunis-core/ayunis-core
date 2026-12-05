import {
  useUsageControllerGetUsageStats,
  useUsageControllerGetCategoryUsage,
  useUsageControllerGetUserUsage,
  useApiKeyUsageControllerGetApiKeyUsage,
} from '@ayunis/api-client';
import type { UsageOverviewHooks } from '@/widgets/usage-overview';
import { useCreditUsage } from '@/pages/admin-settings/usage-settings/api/useCreditUsage';

/**
 * UsageOverview data adapter for the org admin's own organization. Each hook
 * maps to the org-scoped /usage/* endpoints (orgId derived from the session).
 * Org admins see consumption by category only, without model breakdowns.
 */
export const ownOrgUsageHooks: UsageOverviewHooks = {
  useCreditUsage,
  useUsageStats: (params) => useUsageControllerGetUsageStats(params),
  useCategoryUsage: (params) => useUsageControllerGetCategoryUsage(params),
  useUserUsage: (params) => useUsageControllerGetUserUsage(params),
  useApiKeyUsage: (params) => useApiKeyUsageControllerGetApiKeyUsage(params),
};
